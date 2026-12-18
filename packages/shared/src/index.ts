export type InputType = "code" | "sql" | "dockerfile" | "prompt";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type FindingCategory =
  | "security"
  | "performance"
  | "maintainability"
  | "reliability"
  | "prompt-hygiene";

export type FindingSource = "deterministic" | "ai" | "merged";

export type AnalysisMode = "deterministic" | "server-ai" | "byok";

export type AiStatus = "not_requested" | "completed" | "fallback" | "cached";

export type FallbackReason =
  | "ai_disabled_no_key"
  | "quota_exceeded"
  | "provider_rate_limited"
  | "provider_timeout"
  | "provider_error"
  | "invalid_ai_json"
  | "validation_failed"
  | "byok_invalid_endpoint"
  | "byok_missing_key"
  | "redis_unavailable"
  | null;

export const DEFAULT_BYOK_MODELS = {
  "groq": "llama-3.3-70b-versatile",
  "openai": "gpt-4o-mini",
  "anthropic": "claude-3-5-haiku-latest",
  "google": "gemini-2.0-flash",
  "openrouter": "meta-llama/llama-3.3-70b-instruct:free"
} as const;
export type ByokProvider = keyof typeof DEFAULT_BYOK_MODELS;

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
  info: number;
}

export interface Finding {
  ruleId: string;
  title: string;
  category: FindingCategory;
  severity: Severity;
  line: number | null;
  col: number | null;
  evidence: string;
  explanation: string;
  recommendation: string;
  suggestedDiff: string | null;
  noDiffReason: string | null;
  source?: FindingSource;
}

export interface TokenEstimate {
  estimatedTokens: number;
  heuristic: string;
  limitations: string;
}

export interface AnalysisEngineInput {
  inputType: InputType;
  language?: string;
  content: string;
}

export interface AnalysisEngineResult {
  engineVersion: string;
  inputType: InputType;
  language: string;
  contentLength: number;
  tokenEstimate: TokenEstimate;
  score: number;
  scoreFormula: string;
  counts: SeverityCounts;
  findings: Finding[];
}

export interface AnalyzeRequestDto {
  inputType: InputType;
  language?: string;
  content: string;
  useAi?: boolean;
  consentExternalAi?: boolean;
  byokProvider?: ByokProvider;
  byokModel?: string;
}

export interface AiQuotaInfoDto {
  limit: number;
  remaining: number;
  windowSec: number;
}

export interface AnalysisResponseDto {
  id: string;
  contentHash: string;
  inputType: InputType;
  language: string;
  contentPreview: string;
  contentLength: number;
  tokenEstimate: TokenEstimate;
  score: number;
  counts: SeverityCounts;
  engineVersion: string;
  cacheHit: boolean;
  mode: AnalysisMode;
  aiStatus: AiStatus;
  fallbackReason: FallbackReason;
  aiProvider: string | null;
  aiModel: string | null;
  promptVersion: string | null;
  aiQuota?: AiQuotaInfoDto;
  createdAt: string;
  findings: Finding[];
}

export interface AnalysisHistoryItemDto {
  id: string;
  contentHash: string;
  inputType: InputType;
  language: string;
  contentPreview: string;
  contentLength: number;
  tokenEstimate: number;
  score: number;
  counts: SeverityCounts;
  engineVersion: string;
  cacheHit: boolean;
  mode: AnalysisMode;
  aiStatus: AiStatus;
  fallbackReason: FallbackReason;
  aiProvider: string | null;
  aiModel: string | null;
  createdAt: string;
}

export interface PaginatedHistoryResponseDto {
  items: AnalysisHistoryItemDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorResponseDto {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
