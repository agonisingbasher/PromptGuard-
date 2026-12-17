import { createHash } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import { z } from "zod";
import { ENGINE_VERSION, analyzeContent, maskSecretsInLine } from "@promptguard/engine";
import type { ApiErrorResponseDto } from "@promptguard/shared";
import type { Env } from "./env.js";
import { checkDbHealth, createDbPool } from "./db.js";
import { checkRedisHealth, createRedisClient } from "./redis.js";
import { createRateLimitHook } from "./rateLimit.js";
import { AnalysisRepository } from "./repository.js";

function normalizeContent(raw: string): string {
  return raw.replace(/\r\n/g, "\n").trim();
}

function buildContentHash(inputType: string, language: string, normalized: string): string {
  return createHash("sha256")
    .update(`${ENGINE_VERSION}:${inputType}:${language}:${normalized}`, "utf8")
    .digest("hex");
}

function buildSafePreview(normalized: string): string {
  const firstLines = normalized.split("\n").slice(0, 3).map(maskSecretsInLine).join("\n");
  if (firstLines.length <= 240) {
    return firstLines;
  }
  return `${firstLines.slice(0, 237)}...`;
}

export async function buildServer(env: Env): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: env.LOG_LEVEL },
    bodyLimit: env.MAX_PAYLOAD_BYTES,
    trustProxy: env.TRUST_PROXY
  });

  const pool = createDbPool(env.DATABASE_URL);
  const redis = createRedisClient(env.REDIS_URL);
  const repository = new AnalysisRepository(pool);

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    methods: ["GET", "POST", "OPTIONS"]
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
          message: "Dados de entrada inválidos.",
          details: error.issues.map(({path, code}) => ({path, code}))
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
    content: z.string().min(1).max(env.MAX_CONTENT_CHARS)
  });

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

    const language = (body.language ?? body.inputType).toLowerCase();
    const contentHash = buildContentHash(body.inputType, language, normalized);

    const cached = await repository.findCachedByHash(contentHash, ENGINE_VERSION);
    if (cached) {
      return reply.code(200).send(cached);
    }

    const result = analyzeContent({
      inputType: body.inputType,
      language,
      content: normalized
    });

    const saved = await repository.saveAnalysisWithFindings(
      contentHash,
      buildSafePreview(normalized),
      result
    );

    return reply.code(201).send(saved);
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
