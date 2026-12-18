import { normalizeLanguage } from "@promptguard/shared";
import { createHash } from "node:crypto";
import { DEFAULT_BYOK_MODELS, type AnalysisEngineResult } from "@promptguard/shared";
import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import { z } from "zod";
import { ENGINE_VERSION, analyzeContent, maskSecretsInLine } from "@promptguard/engine";
import type {
  AiQuotaInfoDto,
  AiStatus,
  AnalysisMode,
  ApiErrorResponseDto,
  ByokProvider,
  FallbackReason
} from "@promptguard/shared";
import type { Env } from "./env.js";
import { checkDbHealth, createDbPool } from "./db.js";
import { checkRedisHealth, createRedisClient } from "./redis.js";
import { createRateLimitHook } from "./rateLimit.js";
import { consumeAiQuota } from "./aiRateLimit.js";
import { AnalysisRepository } from "./repository.js";
import { buildAiUserMessage } from "./ai/prompt.js";
import { callAiProvider } from "./ai/client.js";
import { mergeDeterministicAndAiFindings } from "./ai/merge.js";

export function redactFields(fields: Record<string, unknown>): Record<string, unknown> {
  const clean = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(clean);
    if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
    return Object.fromEntries(Object.entries(value).map(([key, v]) =>
      [key, /^(x-byok-key|authorization|apikey|byokkey)$/i.test(key) ? "[REDACTED]" : clean(v)]));
  };
  return clean(fields) as Record<string, unknown>;
}

function normalizeContent(raw: string): string {
  return raw.replace(/\r\n/g, "\n").trim();
}

function maskContentMultiline(normalized: string): string {
  return normalized
    .split("\n")
    .map((line) => maskSecretsInLine(line))
    .join("\n");
}

function buildContentHash(params: {
  inputType: string;
  language: string;
  maskedContent: string;
  mode: AnalysisMode;
  promptVersion: string;
  provider: string;
  model: string;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        ENGINE_VERSION,
        params.promptVersion,
        params.mode,
        params.provider,
        params.model,
        params.inputType,
        params.language,
        params.maskedContent
      ]),
      "utf8"
    )
    .digest("hex");
}

function buildSafePreview(normalized: string): string {
  const maskedLines = normalized
    .split("\n")
    .slice(0, 3)
    .map((line) => maskSecretsInLine(line))
    .join("\n");
  if (maskedLines.length <= 240) {
    return maskedLines;
  }
  return `${maskedLines.slice(0, 237)}...`;
}

export interface BuildServerDeps {
  fetchImpl?: typeof fetch;
}

export async function buildServer(
  env: Env,
  deps: BuildServerDeps = {}
): Promise<FastifyInstance> {
  const app = Fastify({
    disableRequestLogging: true,
    logger: {
      level: env.LOG_LEVEL,
      redact: { paths: ["req.headers['x-byok-key']", "req.headers.authorization", "headers", "byokKey", "apiKey"], censor: "[REDACTED]" },
      serializers: {
        req: req => ({ method: req.method, id: req.id }),
        err: () => ({ type:"Error", stack:"", message: "API error" })
      },
      formatters: {
        log: fields => redactFields(fields)
      }
    },
    bodyLimit: env.MAX_PAYLOAD_BYTES,
    trustProxy: env.TRUST_PROXY
  });

  const pool = createDbPool(env.DATABASE_URL);
  const redis = createRedisClient(env.REDIS_URL);
  const repository = new AnalysisRepository(pool);

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "x-byok-key"]
  });

  app.addHook(
    "onRequest",
    createRateLimitHook(redis, {
      windowSec: env.RATE_LIMIT_WINDOW_SEC,
      maxRequests: env.RATE_LIMIT_MAX_REQUESTS
    })
  );

  app.setErrorHandler((error, request, reply) => {
    const statusCode =
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      typeof (error as { statusCode?: unknown }).statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500;

    if (statusCode === 413) {
      const payload: ApiErrorResponseDto = {
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: `O tamanho do payload excede o limite permitido (${env.MAX_PAYLOAD_BYTES} bytes).`
        }
      };
      return reply.code(413).send(payload);
    }

    if (error instanceof z.ZodError) {
      const payload: ApiErrorResponseDto = {
        error: {
          code: "VALIDATION_ERROR",
          message: "Dados de entrada inválidos."
        }
      };
      return reply.code(400).send(payload);
    }

    request.log.error({ statusCode }, "Erro não tratado na API.");
    const payload: ApiErrorResponseDto = {
      error: {
        code: statusCode >= 500 ? "INTERNAL_ERROR" : "BAD_REQUEST",
        message:
          statusCode >= 500
            ? "Erro interno ao processar a solicitação."
            : "Solicitação inválida."
      }
    };
    return reply.code(statusCode).send(payload);
  });

  app.get("/health", async (_request, reply) => {
    return reply.code(200).send({
      status: "ok",
      service: "promptguard-api",
      engineVersion: ENGINE_VERSION,
      timestamp: new Date().toISOString()
    });
  });

  app.get("/ready", async (_request, reply) => {
    const [dbOk, redisOk] = await Promise.all([checkDbHealth(pool), checkRedisHealth(redis)]);
    const ready = dbOk && redisOk;
    return reply.code(ready ? 200 : 503).send({
      status: ready ? "ready" : "degraded",
      checks: {
        postgres: dbOk ? "ok" : "error",
        redis: redisOk ? "ok" : "error"
      },
      timestamp: new Date().toISOString()
    });
  });

  const analyzeBodySchema = z.object({
    inputType: z.enum(["code", "sql", "dockerfile", "prompt"]),
    language: z.string().trim().min(1).max(40).optional(),
    content: z.string().min(1).max(env.MAX_CONTENT_CHARS),
    useAi: z.boolean().optional().default(false),
    consentExternalAi: z.boolean().optional().default(false),
    byokProvider: z.enum(["groq", "openai", "anthropic", "google", "openrouter"]).optional(),
    byokModel: z.string().trim().min(1).max(80).optional(),
    byokEndpoint: z.never().optional()
  }).strict();

  app.post("/api/analyses", async (request, reply) => {
    const body = analyzeBodySchema.parse(request.body);
    const normalized = normalizeContent(body.content);
    if (!normalized) {
      const payload: ApiErrorResponseDto = {
        error: {
          code: "EMPTY_CONTENT",
          message: "O conteúdo enviado para análise não pode estar vazio."
        }
      };
      return reply.code(400).send(payload);
    }

    const language = normalizeLanguage(body.inputType === "sql" ? "sql" : body.language ?? body.inputType);
    const maskedContent = maskContentMultiline(normalized);
    const safePreview = buildSafePreview(normalized);

    // Leitura segura da chave BYOK apenas do header (nunca query string, nunca logada)
    const rawByokHeader = request.headers["x-byok-key"];
    let byokKey = typeof rawByokHeader === "string" ? rawByokHeader.trim() : "";

    if ((byokKey || body.byokModel) && !body.byokProvider ||
        [byokKey, env.GROQ_API_KEY].some(key => key && JSON.stringify(body).includes(key))) {
      return reply.code(400).send({error:{code:"INVALID_CREDENTIAL_CONTEXT",message:"Credencial inválida."}});
    }
    const isByok = Boolean(body.useAi && body.byokProvider);
    const mode: AnalysisMode = !body.useAi
      ? "deterministic"
      : isByok
        ? "byok"
        : "server-ai";

    if (body.useAi && !body.consentExternalAi) {
      const payload: ApiErrorResponseDto = {
        error: {
          code: "CONSENT_REQUIRED",
          message: "É necessário confirmar o consentimento antes de enviar conteúdo mascarado para provedor externo de IA."
        }
      };
      return reply.code(400).send(payload);
    }

    const provider: ByokProvider | "none" = !body.useAi
      ? "none"
      : (body.byokProvider ?? "groq");
    const model = !body.useAi
      ? "none"
      : (body.byokProvider ? body.byokModel ?? DEFAULT_BYOK_MODELS[body.byokProvider] : env.GROQ_MODEL);

    const contentHash = buildContentHash({
      inputType: body.inputType,
      language,
      maskedContent,
      mode,
      promptVersion: mode === "deterministic" ? "none" : env.PROMPT_VERSION,
      provider,
      model
    });

    // 1. Consulta cache ANTES de consumir quota ou chamar IA (BYOK nunca compartilha cache)
    if (!isByok) {
      const cached = await repository.findCachedByHash(contentHash, ENGINE_VERSION);
      if (cached) {
        return reply.code(200).send(cached);
      }
    }

    // 2. Motor determinístico sempre roda primeiro (serve também como fallback completo)
    const deterministicResult = analyzeContent({
      inputType: body.inputType,
      language,
      content: normalized
    });

    let finalResult: AnalysisEngineResult = {
      ...deterministicResult,
      findings: deterministicResult.findings.map((f) => ({
        ...f,
        source: "deterministic" as const
      }))
    };

    let aiStatus: AiStatus = "not_requested";
    let fallbackReason: FallbackReason = null;
    let aiQuota: AiQuotaInfoDto | undefined;
    let shouldCache = !isByok;

    if (mode === "server-ai" || mode === "byok") {
      const canProceedWithAi = (() => {
        if (mode === "server-ai" && !env.GROQ_API_KEY.trim()) {
          aiStatus = "fallback";
          fallbackReason = "ai_disabled_no_key";
          shouldCache = false;
          return false;
        }
        if (mode === "byok" && !byokKey) {
          aiStatus = "fallback";
          fallbackReason = "byok_missing_key";
          shouldCache = false;
          return false;
        }
        return true;
      })();

      if (canProceedWithAi) {
        let quotaOk = true;

        // Quota diária aplicada apenas para chave do servidor
        if (mode === "server-ai") {
          const quotaCheck = await consumeAiQuota(redis, request.ip || "unknown", {
            maxPerWindow: env.AI_DAILY_QUOTA_PER_IP,
            windowSec: env.AI_QUOTA_WINDOW_SEC
          });
          aiQuota = quotaCheck.quota;
          reply.header("X-AI-Quota-Limit", String(quotaCheck.quota.limit));
          reply.header("X-AI-Quota-Remaining", String(quotaCheck.quota.remaining));

          if (!quotaCheck.allowed) {
            quotaOk = false;
            aiStatus = "fallback";
            fallbackReason = quotaCheck.redisFailed ? "redis_unavailable" : "quota_exceeded";
            shouldCache = false;
          }
        }

        if (quotaOk) {
          const userMessage = buildAiUserMessage(
            body.inputType,
            language,
            maskedContent,
            deterministicResult.findings
          );

          const aiResult = await callAiProvider({
            provider: (body.byokProvider ?? "groq") as ByokProvider,
            apiKey: mode === "byok" ? byokKey : env.GROQ_API_KEY,
            model,
            userMessage,
            timeoutMs: env.AI_TIMEOUT_MS,
            maxResponseBytes: env.AI_MAX_RESPONSE_BYTES,
            fetchImpl: deps.fetchImpl
          });

          // Limpeza imediata da referência da chave em memória
          byokKey = "";

          if (aiResult.ok) {
            const merged = mergeDeterministicAndAiFindings(
              deterministicResult.findings,
              aiResult.findings
            );
            finalResult = {
              ...deterministicResult,
              findings: merged.findings,
              counts: merged.counts,
              score: merged.score
            };
            aiStatus = "completed";
            fallbackReason = null;
          } else {
            aiStatus = "fallback";
            fallbackReason = aiResult.reason;
            shouldCache = false;
          }
        }
      }
    }

    const saved = await repository.saveAnalysisWithFindings(
      contentHash,
      safePreview,
      finalResult,
      {
        mode,
        aiStatus,
        fallbackReason,
        aiProvider: provider === "none" ? null : provider,
        aiModel: model === "none" ? null : model,
        promptVersion: mode === "deterministic" ? null : env.PROMPT_VERSION,
        shouldCache
      }
    );

    return reply.code(201).send(aiQuota ? { ...saved, aiQuota } : saved);
  });

  const paramsIdSchema = z.object({
    id: z.string().uuid()
  });

  app.get("/api/analyses/:id", async (request, reply) => {
    const { id } = paramsIdSchema.parse(request.params);
    const found = await repository.findById(id);
    if (!found) {
      const payload: ApiErrorResponseDto = {
        error: {
          code: "NOT_FOUND",
          message: "Análise não encontrada."
        }
      };
      return reply.code(404).send(payload);
    }
    return reply.code(200).send(found);
  });

  const historyQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    inputType: z.enum(["code", "sql", "dockerfile", "prompt"]).optional()
  });

  app.get("/api/analyses", async (request, reply) => {
    const query = historyQuerySchema.parse(request.query);
    const history = await repository.listHistory(query.page, query.limit, query.inputType);
    return reply.code(200).send(history);
  });

  app.addHook("onClose", async () => {
    await Promise.allSettled([pool.end(), redis.quit()]);
  });

  return app;
}
