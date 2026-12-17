import type { FastifyReply, FastifyRequest } from "fastify";
import type { Redis } from "ioredis";

export interface RateLimitConfig {
  windowSec: number;
  maxRequests: number;
}

export function createRateLimitHook(redis: Redis, config: RateLimitConfig) {
  return async function rateLimitHook(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    if (request.url === "/health" || request.url === "/ready") {
      return;
    }

    const ip = request.ip || "unknown";
    const bucket = Math.floor(Date.now() / (config.windowSec * 1000));
    const key = `pg:rl:${ip}:${bucket}`;

    try {
      const current = await redis.incr(key);
      if (current === 1) {
        await redis.expire(key, config.windowSec + 1);
      }

      const remaining = Math.max(0, config.maxRequests - current);
      reply.header("X-RateLimit-Limit", String(config.maxRequests));
      reply.header("X-RateLimit-Remaining", String(remaining));
      reply.header("X-RateLimit-Window", String(config.windowSec));

      if (current > config.maxRequests) {
        reply.header("Retry-After", String(config.windowSec));
        await reply.code(429).send({
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Limite de requisições por IP excedido. Tente novamente em instantes."
          }
        });
      }
    } catch {
      request.log.warn({ ip }, "Redis indisponível durante verificação de rate limit.");
    }
  };
}
