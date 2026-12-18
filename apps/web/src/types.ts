export type Lang = "pt-BR" | "en" | "es" | "fr";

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

import type { ByokProvider } from "@promptguard/shared";
export type { ByokProvider };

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

export type ProviderErrorCode =
  | "auth"
  | "model_access"
  | "model_not_found"
  | "rate_limit"
  | "bad_request"
  | "provider_unavailable"
  | "network"
  | "timeout"
  | "invalid_json"
  | "validation_failed"
  | "unknown";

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

export interface AnalyzePayload {
  inputType: InputType;
  language: string;
  content: string;
  useAi: boolean;
  consentExternalAi: boolean;
  byokProvider?: ByokProvider;
  byokModel?: string;
  byokKey?: string;
}
