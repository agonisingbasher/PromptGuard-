import type { Pool, PoolClient } from "pg";
import type {
  AiStatus,
  AnalysisEngineResult,
  AnalysisHistoryItemDto,
  AnalysisMode,
  AnalysisResponseDto,
  FallbackReason,
  Finding,
  FindingCategory,
  FindingSource,
  InputType,
  PaginatedHistoryResponseDto,
  Severity
} from "@promptguard/shared";

interface AnalysisRow {
  id: string;
  content_hash: string;
  input_type: InputType;
  language: string;
  content_preview: string;
  content_length: number;
  token_estimate: number;
  token_heuristic: string;
  score: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  info_count: number;
  engine_version: string;
  cache_hit: boolean;
  mode: AnalysisMode;
  ai_status: AiStatus;
  fallback_reason: FallbackReason;
  ai_provider: string | null;
  ai_model: string | null;
  prompt_version: string | null;
  created_at: Date;
}

interface FindingRow {
  rule_id: string;
  title: string;
  category: FindingCategory;
  severity: Severity;
  line: number | null;
  col: number | null;
  evidence: string;
  explanation: string;
  recommendation: string;
  suggested_diff: string | null;
  no_diff_reason: string | null;
  source: FindingSource;
}

export interface SaveAnalysisMeta {
  mode: AnalysisMode;
  aiStatus: AiStatus;
  fallbackReason: FallbackReason;
  aiProvider: string | null;
  aiModel: string | null;
  promptVersion: string | null;
  shouldCache: boolean;
}

function mapFindingRow(row: FindingRow): Finding {
  return {
    ruleId: row.rule_id,
    title: row.title,
    category: row.category,
    severity: row.severity,
    line: row.line,
    col: row.col,
    evidence: row.evidence,
    explanation: row.explanation,
    recommendation: row.recommendation,
    suggestedDiff: row.suggested_diff,
    noDiffReason: row.no_diff_reason,
    source: row.source ?? "deterministic"
  };
}

function mapAnalysisRow(
  row: AnalysisRow,
  findings: Finding[],
  cacheHitOverride?: boolean
): AnalysisResponseDto {
  return {
    id: row.id,
    contentHash: row.content_hash.trim(),
    inputType: row.input_type,
    language: row.language,
    contentPreview: row.content_preview,
    contentLength: row.content_length,
    tokenEstimate: {
      estimatedTokens: row.token_estimate,
      heuristic: row.token_heuristic,
      limitations:
        "Estimativa heurística local; pode divergir da contagem real de um tokenizador específico."
    },
    score: row.score,
    counts: {
      critical: row.critical_count,
      high: row.high_count,
      medium: row.medium_count,
      low: row.low_count,
      info: row.info_count
    },
    engineVersion: row.engine_version,
    cacheHit: cacheHitOverride ?? row.cache_hit,
    mode: row.mode ?? "deterministic",
    aiStatus: cacheHitOverride ? "cached" : (row.ai_status ?? "not_requested"),
    fallbackReason: row.fallback_reason ?? null,
    aiProvider: row.ai_provider ?? null,
    aiModel: row.ai_model ?? null,
    promptVersion: row.prompt_version ?? null,
    createdAt: row.created_at.toISOString(),
    findings
  };
}

export class AnalysisRepository {
  constructor(private readonly pool: Pool) {}

  async findCachedByHash(
    contentHash: string,
    engineVersion: string
  ): Promise<AnalysisResponseDto | null> {
    const cacheQuery = await this.pool.query<{ analysis_id: string }>(
      `SELECT analysis_id
       FROM analysis_cache
       WHERE content_hash = $1 AND engine_version = $2
       LIMIT 1`,
      [contentHash, engineVersion]
    );

    const cacheRow = cacheQuery.rows[0];
    if (!cacheRow) {
      return null;
    }

    const analysis = await this.findById(cacheRow.analysis_id);
    if (!analysis) {
      return null;
    }

    await this.pool.query(
      `UPDATE analysis_cache
       SET hit_count = hit_count + 1, updated_at = NOW()
       WHERE content_hash = $1`,
      [contentHash]
    );

    return {
      ...analysis,
      cacheHit: true,
      aiStatus: "cached"
    };
  }

  async saveAnalysisWithFindings(
    contentHash: string,
    contentPreview: string,
    result: AnalysisEngineResult,
    meta: SaveAnalysisMeta
  ): Promise<AnalysisResponseDto> {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const inserted = await client.query<AnalysisRow>(
        `INSERT INTO analyses (
          content_hash,
          input_type,
          language,
          content_preview,
          content_length,
          token_estimate,
          token_heuristic,
          score,
          critical_count,
          high_count,
          medium_count,
          low_count,
          info_count,
          engine_version,
          cache_hit,
          mode,
          ai_status,
          fallback_reason,
          ai_provider,
          ai_model,
          prompt_version
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
        RETURNING *`,
        [
          contentHash,
          result.inputType,
          result.language,
          contentPreview,
          result.contentLength,
          result.tokenEstimate.estimatedTokens,
          result.tokenEstimate.heuristic,
          result.score,
          result.counts.critical,
          result.counts.high,
          result.counts.medium,
          result.counts.low,
          result.counts.info,
          result.engineVersion,
          false,
          meta.mode,
          meta.aiStatus,
          meta.fallbackReason,
          meta.aiProvider,
          meta.aiModel,
          meta.promptVersion
        ]
      );

      const analysisRow = inserted.rows[0];
      if (!analysisRow) {
        throw new Error("Falha ao persistir análise no banco de dados.");
      }

      for (const finding of result.findings) {
        await client.query(
          `INSERT INTO findings (
            analysis_id,
            rule_id,
            title,
            category,
            severity,
            line,
            col,
            evidence,
            explanation,
            recommendation,
            suggested_diff,
            no_diff_reason,
            source
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [
            analysisRow.id,
            finding.ruleId,
            finding.title,
            finding.category,
            finding.severity,
            finding.line,
            finding.col,
            finding.evidence,
            finding.explanation,
            finding.recommendation,
            finding.suggestedDiff,
            finding.noDiffReason,
            finding.source ?? "deterministic"
          ]
        );
      }

      if (meta.shouldCache) {
        await client.query(
          `INSERT INTO analysis_cache (
            content_hash,
            analysis_id,
            engine_version,
            input_type,
            hit_count
          ) VALUES ($1,$2,$3,$4,0)
          ON CONFLICT (content_hash) DO UPDATE SET
            analysis_id = EXCLUDED.analysis_id,
            engine_version = EXCLUDED.engine_version,
            input_type = EXCLUDED.input_type,
            updated_at = NOW()`,
          [contentHash, analysisRow.id, result.engineVersion, result.inputType]
        );
      }

      await client.query("COMMIT");

      return {
        ...mapAnalysisRow(analysisRow, result.findings, false),
        tokenEstimate: result.tokenEstimate
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async findById(id: string): Promise<AnalysisResponseDto | null> {
    const analysisRes = await this.pool.query<AnalysisRow>(
      `SELECT * FROM analyses WHERE id = $1 LIMIT 1`,
      [id]
    );
    const analysisRow = analysisRes.rows[0];
    if (!analysisRow) {
      return null;
    }

    const findingsRes = await this.pool.query<FindingRow>(
      `SELECT rule_id, title, category, severity, line, col, evidence, explanation, recommendation, suggested_diff, no_diff_reason, source
       FROM findings
       WHERE analysis_id = $1
       ORDER BY
         CASE severity
           WHEN 'critical' THEN 1
           WHEN 'high' THEN 2
           WHEN 'medium' THEN 3
           WHEN 'low' THEN 4
           ELSE 5
         END,
         line ASC NULLS LAST,
         rule_id ASC`,
      [id]
    );

    return mapAnalysisRow(analysisRow, findingsRes.rows.map(mapFindingRow));
  }

  async listHistory(
    page: number,
    limit: number,
    inputType?: InputType
  ): Promise<PaginatedHistoryResponseDto> {
    const offset = (page - 1) * limit;
    const params: unknown[] = [];
    let whereClause = "";

    if (inputType) {
      params.push(inputType);
      whereClause = `WHERE input_type = $${params.length}`;
    }

    const countRes = await this.pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM analyses ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.total ?? "0");

    const dataParams = [...params, limit, offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const rowsRes = await this.pool.query<AnalysisRow>(
      `SELECT * FROM analyses
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    const items: AnalysisHistoryItemDto[] = rowsRes.rows.map((row) => ({
      id: row.id,
      contentHash: row.content_hash.trim(),
      inputType: row.input_type,
      language: row.language,
      contentPreview: row.content_preview,
      contentLength: row.content_length,
      tokenEstimate: row.token_estimate,
      score: row.score,
      counts: {
        critical: row.critical_count,
        high: row.high_count,
        medium: row.medium_count,
        low: row.low_count,
        info: row.info_count
      },
      engineVersion: row.engine_version,
      cacheHit: row.cache_hit,
      mode: row.mode ?? "deterministic",
      aiStatus: row.ai_status ?? "not_requested",
      fallbackReason: row.fallback_reason ?? null,
      aiProvider: row.ai_provider ?? null,
      aiModel: row.ai_model ?? null,
      createdAt: row.created_at.toISOString()
    }));

    return {
      items,
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit)
    };
  }
}
