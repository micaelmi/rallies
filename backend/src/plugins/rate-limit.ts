import rateLimit from "@fastify/rate-limit";
import fp from "fastify-plugin";
import { Redis } from "ioredis";
import { AppError } from "../shared/errors/app-error.js";

export const GLOBAL_RATE_LIMIT = {
  max: 100,
  timeWindow: "1 minute"
} as const;

export const SENSITIVE_RATE_LIMIT = {
  max: 15,
  timeWindow: "1 minute"
} as const;

export const WALLET_RATE_LIMIT = {
  max: 30,
  timeWindow: "1 minute"
} as const;

export const WEBHOOK_RATE_LIMIT = {
  max: 60,
  timeWindow: "1 minute"
} as const;

export type RateLimitPluginOptions = {
  globalMax?: number;
  timeWindow?: string | number;
};

export const rateLimitPlugin = fp<RateLimitPluginOptions>(
  async (app, opts) => {
    let redisClient: Redis | undefined;

    if (app.config?.REDIS_URL && app.config.NODE_ENV !== "test") {
      try {
        const candidate = new Redis(app.config.REDIS_URL, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
          connectTimeout: 1500
        });
        candidate.on("error", (err) => {
          app.log.warn({ err }, "rate_limit_redis_error");
        });
        await candidate.connect();
        redisClient = candidate;
        app.addHook("onClose", async () => {
          await candidate.quit().catch(() => {
            candidate.disconnect();
          });
        });
      } catch (err) {
        app.log.warn(
          { err },
          "rate_limit_redis_unavailable_falling_back_to_memory"
        );
      }
    }

    await app.register(rateLimit, {
      global: true,
      max: opts.globalMax ?? GLOBAL_RATE_LIMIT.max,
      timeWindow: opts.timeWindow ?? GLOBAL_RATE_LIMIT.timeWindow,
      ...(redisClient ? { redis: redisClient } : {}),
      addHeadersOnExceeding: {
        "x-ratelimit-limit": true,
        "x-ratelimit-remaining": true,
        "x-ratelimit-reset": true
      },
      addHeaders: {
        "x-ratelimit-limit": true,
        "x-ratelimit-remaining": true,
        "x-ratelimit-reset": true,
        "retry-after": true
      },
      errorResponseBuilder: (_request, context) =>
        new AppError({
          code: "RATE_LIMIT_EXCEEDED",
          messageKey: "errors.rate_limit.too_many_requests",
          statusCode: 429,
          details: {
            retryAfter: context.after
          }
        })
    });
  }
);
