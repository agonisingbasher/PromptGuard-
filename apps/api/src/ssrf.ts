import type { ByokProvider } from "@promptguard/shared";

// No request-controlled URLs or redirects.
const endpoints: Record<ByokProvider, string> = {
  groq: "https://api.groq.com/openai/v1/chat/completions",
  openai: "https://api.openai.com/v1/chat/completions",
  google: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  anthropic: "https://api.anthropic.com/v1/messages",
  openrouter: "https://openrouter.ai/api/v1/chat/completions"
};

export function providerUrl(provider: ByokProvider) {
  return Object.hasOwn(endpoints, provider) ? endpoints[provider] : undefined;
}
