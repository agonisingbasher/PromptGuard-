import { createHash } from "node:crypto";
import type { Redis } from "ioredis";
import type { AiQuotaInfoDto } from "@promptguard/shared";

export interface AiQuotaConfig {
  maxPerWindow: number;
  windowSec: number;
}

export interface AiQuotaCheckResult {
  allowed: boolean;
  quota: AiQuotaInfoDto;
  redisFailed: boolean;
}

function hashIpForKey(ip: string): string {
  return createHash("sha256").update(`ai-quota:${ip}`, "utf8").digest("hex").slice(0, 24);
}

export async function consumeAiQuota(
  redis: Redis,
  ip: string,
  config: AiQuotaConfig
): Promise<AiQuotaCheckResult> {
  if (config.maxPerWindow <= 0) {
    return {
      allowed: false,
      quota: { limit: 0, remaining: 0, windowSec: config.windowSec },
      redisFailed: false
    };
  }

  const bucket = Math.floor(Date.now() / (config.windowSec * 1000));
  const key = `pg:aiq:${hashIpForKey(ip)}:${bucket}`;

  try {
    const current = await redis.incr(key);
    if (current === 1) {
      await redis.expire(key, config.windowSec + 60);
    }

    const remaining = Math.max(0, config.maxPerWindow - current);
    return {
      allowed: current <= config.maxPerWindow,
      quota: {
        limit: config.maxPerWindow,
        remaining,
        windowSec: config.windowSec
      },
      redisFailed: false
    };
  } catch {
    // Fail-closed para quota de IA: evita amplificar custo em caso de falha do Redis
    return {
      allowed: false,
      quota: {
        limit: config.maxPerWindow,
        remaining: 0,
        windowSec: config.windowSec
      },
      redisFailed: true
    };
  }
}
