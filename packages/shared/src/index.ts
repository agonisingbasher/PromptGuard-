export type InputType = "code" | "sql" | "dockerfile" | "prompt";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type FindingCategory =
  | "security"
  | "performance"
  | "maintainability"
  | "reliability"
  | "prompt-hygiene";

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
