import { describe, expect, it } from "vitest";
import { DEFAULT_BYOK_MODELS } from "@promptguard/shared";
import { classifyProviderError } from "../api";

describe("Groq BYOK", () => {
  it("usa modelo atual, não o descontinuado", () => {
    expect(DEFAULT_BYOK_MODELS.groq).toBe("openai/gpt-oss-120b");
  });

  it("classifica erros do provedor", () => {
    expect(classifyProviderError(401, "Invalid API Key")).toBe("auth");
    expect(classifyProviderError(403, "permission denied")).toBe("model_access");
    expect(classifyProviderError(404, "model decommissioned")).toBe("model_not_found");
    expect(classifyProviderError(429, "rate limit")).toBe("rate_limit");
    expect(classifyProviderError(400, "bad request")).toBe("bad_request");
    expect(classifyProviderError(503, "unavailable")).toBe("provider_unavailable");
  });
});
