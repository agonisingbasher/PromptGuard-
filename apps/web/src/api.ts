import type {
  AnalysisResponseDto,
  AnalyzePayload,
  PaginatedHistoryResponseDto
} from "./types";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/+$/, "");

export async function runAnalysis(payload: AnalyzePayload): Promise<AnalysisResponseDto> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };

  // Chave BYOK vai SOMENTE no header dedicado da requisição atual
  if (payload.useAi && payload.byokProvider && payload.byokKey) {
    headers["x-byok-key"] = payload.byokKey;
  }

  const body = {
    inputType: payload.inputType,
    language: payload.language,
    content: payload.content,
    useAi: payload.useAi,
    consentExternalAi: payload.consentExternalAi,
    ...(payload.byokProvider ? { byokProvider: payload.byokProvider } : {}),
    ...(payload.byokModel?.trim() ? { byokModel: payload.byokModel.trim() } : {})
  };

  const response = await fetch(`${API_BASE_URL}/api/analyses`, {
    method: "POST", redirect: "error",
    headers,
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errData = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(errData?.error?.message || `HTTP ${response.status}`);
  }

  return (await response.json()) as AnalysisResponseDto;
}

export async function fetchHistory(limit = 10): Promise<PaginatedHistoryResponseDto> {
  const response = await fetch(`${API_BASE_URL}/api/analyses?page=1&limit=${limit}`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as PaginatedHistoryResponseDto;
}

export async function fetchAnalysisById(id: string): Promise<AnalysisResponseDto> {
  const response = await fetch(`${API_BASE_URL}/api/analyses/${encodeURIComponent(id)}`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as AnalysisResponseDto;
}
