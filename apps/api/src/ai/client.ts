import type { ByokProvider, FallbackReason, Finding } from "@promptguard/shared";
import { providerUrl } from "../ssrf.js";
import { AI_SYSTEM_PROMPT } from "./prompt.js";
import { parseAndValidateAiJson } from "./schema.js"; const FINDINGS_JSON_SCHEMA = { type: "object", additionalProperties: false, required: ["findings"], properties: { findings: { type: "array", items: { type: "object", additionalProperties: false, required: ["ruleId", "title", "category", "severity", "line", "col", "evidence", "explanation", "recommendation", "suggestedDiff", "noDiffReason"], properties: { ruleId: { type: "string" }, title: { type: "string" }, category: { type: "string", enum: ["security", "performance", "maintainability", "reliability", "prompt-hygiene"] }, severity: { type: "string", enum: ["critical", "high", "medium", "low", "info"] }, line: { type: ["integer", "null"] }, col: { type: ["integer", "null"] }, evidence: { type: "string" }, explanation: { type: "string" }, recommendation: { type: "string" }, suggestedDiff: { type: ["string", "null"] }, noDiffReason: { type: ["string", "null"] } } } } } } as const;

export interface AiCallRequest {
  provider: ByokProvider;
  apiKey: string;
  model: string;
  userMessage: string;
  timeoutMs: number;
  maxResponseBytes: number;
  fetchImpl?: typeof fetch;
}

export type AiCallResult =
  | {
      ok: true;
      findings: Finding[];
      provider: ByokProvider;
      model: string;
    }
  | {
      ok: false;
      reason: Exclude<FallbackReason, null>;
    };

async function readResponseWithLimit(
  response: Response,
  maxBytes: number
): Promise<string | null> {
  const contentLength = response.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    return null;
  }
  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return null;
  }
  return text;
}

export async function callAiProvider(req: AiCallRequest): Promise<AiCallResult> {
  if (!req.apiKey.trim()) {
    return { ok: false, reason: "byok_missing_key" };
  }

  const endpoint = providerUrl(req.provider);
  if (!endpoint) {
    return { ok: false, reason: "byok_invalid_endpoint" };
  }

  const fetchFn = req.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), req.timeoutMs);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json"
    };
    const anthropic = req.provider === "anthropic"; const groqGptOss = req.provider === "groq" && req.model.startsWith("openai/gpt-oss");
    if (anthropic) {
      headers["x-api-key"] = req.apiKey.trim();
      headers["anthropic-version"] = "2023-06-01";
    } else {
      headers.Authorization = `Bearer ${req.apiKey.trim()}`;
    }
    const user = { role: "user", content: req.userMessage };
    const body = JSON.stringify({
      model: req.model, temperature: 0,
      ...(anthropic ? { system: AI_SYSTEM_PROMPT, max_tokens: 2500, messages: [user] } :
        { ...(groqGptOss ? { max_completion_tokens: 4000, reasoning_effort: "low", response_format: { type: "json_schema", json_schema: { name: "promptguard_findings", strict: true, schema: FINDINGS_JSON_SCHEMA } } } : { response_format: { type: "json_object" } }), messages: [{ role: "system", content: AI_SYSTEM_PROMPT }, user] })
    });

    const response = await fetchFn(endpoint, {
      method: "POST",
      headers,
      body,
      redirect: "manual",
      signal: controller.signal
    });

    // Recusa redirecionamentos para impedir bypass de SSRF
    if (response.status >= 300 && response.status < 400) {
      return { ok: false, reason: "byok_invalid_endpoint" };
    }

    if (response.status === 429) {
      return { ok: false, reason: "provider_rate_limited" };
    }

    if (!response.ok) {
      return { ok: false, reason: "provider_error" };
    }

    const rawBody = await readResponseWithLimit(response, req.maxResponseBytes);
    if (!rawBody) {
      return { ok: false, reason: "provider_error" };
    }

    let envelope: unknown;
    try {
      envelope = JSON.parse(rawBody);
    } catch {
      return { ok: false, reason: "invalid_ai_json" };
    }

    const messageContent = anthropic
      ? (envelope as {content?: {text?:string}[]})?.content?.[0]?.text :
      typeof envelope === "object" &&
      envelope !== null &&
      "choices" in envelope &&
      Array.isArray((envelope as { choices?: unknown }).choices)
        ? (
            (envelope as { choices: Array<{ message?: { content?: unknown } }> }).choices[0]
              ?.message?.content
          )
        : undefined;

    if (typeof messageContent !== "string" || !messageContent.trim()) {
      return { ok: false, reason: "invalid_ai_json" };
    }

    if (messageContent.includes(req.apiKey)) return {ok:false,reason:"validation_failed"};
    const parsed = parseAndValidateAiJson(messageContent);
    if (!parsed.ok) {
      return { ok: false, reason: parsed.reason };
    }

    return {
      ok: true,
      findings: parsed.findings,
      provider: req.provider,
      model: req.model
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, reason: "provider_timeout" };
    }
    return { ok: false, reason: "provider_error" };
  } finally {
    clearTimeout(timeout);
  }
}
