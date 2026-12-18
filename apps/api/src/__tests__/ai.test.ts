import { describe, expect, it, vi } from "vitest";
import { providerUrl } from "../ssrf.js";
import { consumeAiQuota } from "../aiRateLimit.js";
import { parseAndValidateAiJson } from "../ai/schema.js";
import { callAiProvider } from "../ai/client.js";
import { mergeDeterministicAndAiFindings } from "../ai/merge.js";

describe("SSRF", () => {
  it.each(["http://localhost", "http://169.254.169.254", "https://example.org", "__proto__"])("rejects %s", value => {
    expect(providerUrl(value as never)).toBeUndefined();
  });
});

describe("Lote 3 — Quota diária de IA no Redis", () => {
  it("permite até 3 chamadas por dia por IP e bloqueia a 4ª", async () => {
    let counter = 0;
    const fakeRedis = {
      incr: vi.fn(async () => {
        counter += 1;
        return counter;
      }),
      expire: vi.fn(async () => 1)
    } as unknown as Parameters<typeof consumeAiQuota>[0];

    const r1 = await consumeAiQuota(fakeRedis, "203.0.113.1", { maxPerWindow: 3, windowSec: 86400 });
    const r2 = await consumeAiQuota(fakeRedis, "203.0.113.1", { maxPerWindow: 3, windowSec: 86400 });
    const r3 = await consumeAiQuota(fakeRedis, "203.0.113.1", { maxPerWindow: 3, windowSec: 86400 });
    const r4 = await consumeAiQuota(fakeRedis, "203.0.113.1", { maxPerWindow: 3, windowSec: 86400 });

    expect(r1.allowed).toBe(true);
    expect(r1.quota.remaining).toBe(2);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(true);
    expect(r3.quota.remaining).toBe(0);
    expect(r4.allowed).toBe(false);
  });

  it("faz fail-closed quando o Redis falha", async () => {
    const brokenRedis = {
      incr: vi.fn(async () => {
        throw new Error("redis down");
      }),
      expire: vi.fn(async () => 0)
    } as unknown as Parameters<typeof consumeAiQuota>[0];

    const res = await consumeAiQuota(brokenRedis, "203.0.113.1", {
      maxPerWindow: 3,
      windowSec: 86400
    });
    expect(res.allowed).toBe(false);
    expect(res.redisFailed).toBe(true);
  });
});

describe("Lote 3 — Validação estrita do JSON da IA", () => {
  it("aceita JSON válido e mascara segredo na evidência", () => {
    const raw = JSON.stringify({
      findings: [
        {
          ruleId: "AI-SEC-01",
          title: "Token exposto em comentário",
          category: "security",
          severity: "high",
          line: 2,
          col: 1,
          evidence: "API_KEY=sk-fakekeyforunittest123456",
          explanation: "Chaves de API em texto plano vazam no repositório.",
          recommendation: "Remova a chave e use variáveis de ambiente.",
          suggestedDiff: null,
          noDiffReason: "Requer rotação da credencial."
        }
      ]
    });

    const parsed = parseAndValidateAiJson(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.findings[0]?.evidence).not.toContain("sk-fakekeyforunittest123456");
      expect(parsed.findings[0]?.source).toBe("ai");
    }
  });

  it("rejeita JSON inválido, campo extra e HTML/script", () => {
    expect(parseAndValidateAiJson("{invalido").ok).toBe(false);

    const extraField = JSON.stringify({ findings: [], extra: "forbidden" });
    expect(parseAndValidateAiJson(extraField).ok).toBe(false);

    const xssPayload = JSON.stringify({
      findings: [
        {
          ruleId: "AI-XSS-01",
          title: "<script>alert(1)</script>",
          category: "security",
          severity: "low",
          line: 1,
          col: 1,
          evidence: "ok",
          explanation: "Teste de bloqueio de HTML inseguro.",
          recommendation: "Bloquear HTML na validação.",
          suggestedDiff: null,
          noDiffReason: null
        }
      ]
    });
    expect(parseAndValidateAiJson(xssPayload).ok).toBe(false);
  });
});

describe("Lote 3 — Cliente de IA (fallback em 429, timeout, erro e BYOK)", () => {
  it("retorna fallback provider_rate_limited em HTTP 429", async () => {
    const mockFetch = vi.fn(async () => new Response("rate limited", { status: 429 }));
    const res = await callAiProvider({
      provider: "groq",
      apiKey: "gsk_fake_test_key",
      model: "llama-3.1-8b-instant",
      userMessage: "teste",
      timeoutMs: 2000,
      maxResponseBytes: 10000,
      fetchImpl: mockFetch as unknown as typeof fetch
    });
    expect(res).toEqual({ ok: false, reason: "provider_rate_limited" });
  });

  it("retorna fallback provider_timeout quando fetch aborta", async () => {
    const mockFetch = vi.fn(async () => {
      const err = new Error("aborted");
      err.name = "AbortError";
      throw err;
    });
    const res = await callAiProvider({
      provider: "openai",
      apiKey: "sk-fake-test-key",
      model: "gpt-4o-mini",
      userMessage: "teste",
      timeoutMs: 500,
      maxResponseBytes: 10000,
      fetchImpl: mockFetch as unknown as typeof fetch
    });
    expect(res).toEqual({ ok: false, reason: "provider_timeout" });
  });

  it("retorna byok_missing_key quando provedor externo não tem chave", async () => {
    const res = await callAiProvider({
      provider: "google",
      apiKey: "",
      model: "gemini-2.0-flash",
      userMessage: "teste",
      timeoutMs: 2000,
      maxResponseBytes: 10000,

    });
    expect(res).toEqual({ ok: false, reason: "byok_missing_key" });
  });

  it("mescla achados determinísticos e de IA com deduplicação e recálculo de score", () => {
    const merged = mergeDeterministicAndAiFindings(
      [
        {
          ruleId: "JS001",
          title: "Uso de console.log em código de produção",
          category: "maintainability",
          severity: "low",
          line: 1,
          col: 1,
          evidence: "console.log(1)",
          explanation: "Log direto.",
          recommendation: "Usar logger.",
          suggestedDiff: null,
          noDiffReason: null
        }
      ],
      [
        {
          ruleId: "AI-M-01",
          title: "Uso de console.log em código de produção",
          category: "maintainability",
          severity: "medium",
          line: 1,
          col: 1,
          evidence: "console.log(1)",
          explanation: "Duplicado.",
          recommendation: "Remover.",
          suggestedDiff: "- console.log(1)",
          noDiffReason: null,
          source: "ai"
        },
        {
          ruleId: "AI-S-01",
          title: "Ausência de validação de entrada",
          category: "security",
          severity: "high",
          line: 3,
          col: 1,
          evidence: "req.body",
          explanation: "Sem schema.",
          recommendation: "Validar com Zod.",
          suggestedDiff: null,
          noDiffReason: "Depende do contrato da rota.",
          source: "ai"
        }
      ]
    );

    expect(merged.findings).toHaveLength(2);
    expect(merged.findings.find((f) => f.ruleId === "JS001")?.source).toBe("merged");
    expect(merged.findings.find((f) => f.ruleId === "JS001")?.severity).toBe("medium");
    expect(merged.score).toBe(100 - (15 + 8));
  });
});
