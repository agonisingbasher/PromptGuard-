import { z } from "zod";

const booleanFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === "boolean") {
      return val;
    }
    return val.toLowerCase() === "true" || val === "1";
  });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("production"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().min(1).default("0.0.0.0"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  TRUST_PROXY: booleanFromEnv.default(false),
  MAX_PAYLOAD_BYTES: z.coerce.number().int().min(1024).max(5242880).default(262144),
  MAX_CONTENT_CHARS: z.coerce.number().int().min(100).max(500000).default(120000),
  RATE_LIMIT_WINDOW_SEC: z.coerce.number().int().min(1).max(3600).default(60),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).max(10000).default(30),
  GROQ_API_KEY: z.string().default(""),
  GROQ_MODEL: z.string().trim().min(1).max(80).default("llama-3.1-8b-instant"),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(15000).default(15000),
  AI_MAX_RESPONSE_BYTES: z.coerce.number().int().min(4096).max(524288).default(131072),
  AI_DAILY_QUOTA_PER_IP: z.coerce.number().int().min(0).max(1000).default(3),
  AI_QUOTA_WINDOW_SEC: z.coerce.number().int().min(60).max(604800).default(86400),
  PROMPT_VERSION: z.string().min(1).default("1.0.0"),
  DATABASE_URL: z.string().url().startsWith("postgres"),
  REDIS_URL: z.string().url().startsWith("redis")
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Configuração de ambiente inválida: ${issues}`);
  }
  return parsed.data;
}
