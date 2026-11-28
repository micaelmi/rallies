import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import type { PrismaClient } from "@prisma/client";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider
} from "fastify-type-provider-zod";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppEnv } from "../config/env.js";
import { registerSupportRoutes } from "../modules/support/support.routes.js";
import { registerHealthRoutes } from "../shared/http/health.routes.js";
import { authPlugin } from "./auth.js";
import { errorHandlerPlugin } from "./error-handler.js";
import { localeContextPlugin } from "./locale-context.js";
import { rateLimitPlugin } from "./rate-limit.js";

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const createMockPrisma = () => {
  let seq = 0;
  const user = {
    id: "user_rl_1",
    clerkUserId: "clerk_rl_1",
    email: "rl@rallies.gg",
    role: "USER" as const,
    profile: null
  };

  return {
    $queryRaw: async () => [{ "?column?": 1 }],
    user: {
      findUnique: async () => user
    },
    supportTicket: {
      create: async ({
        data
      }: {
        data: {
          createdById: string;
          type: "SUPPORT" | "FEEDBACK" | "SUGGESTION";
          title: string;
          description: string;
        };
      }) => {
        seq += 1;
        const now = new Date();
        return {
          id: `ticket_rl_${seq}`,
          createdById: data.createdById,
          type: data.type,
          title: data.title,
          description: data.description,
          status: "OPEN" as const,
          answer: null,
          answeredById: null,
          answeredAt: null,
          createdAt: now,
          updatedAt: now
        };
      }
    }
  } as unknown as PrismaClient;
};

describe("Phase 6 Rate Limiting, Security Headers & Concurrency Stress Tests", () => {
  let app: ReturnType<typeof Fastify>;

  beforeEach(async () => {
    app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);

    app.decorate("config", testEnv);
    app.decorate("prisma", createMockPrisma());

    await app.register(helmet, {
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      hsts: {
        maxAge: 63072000,
        includeSubDomains: true,
        preload: true
      }
    });
    await app.register(cors, {
      origin: true,
      methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    });
    await app.register(rateLimitPlugin);
    await app.register(authPlugin, {
      verifyAuthToken: async () => ({ sub: "clerk_rl_1" })
    });
    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(registerHealthRoutes, { prefix: "/api/v1" });
    await app.register(registerSupportRoutes, { prefix: "/api/v1/support" });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("enforces 15 req/min limit on /api/v1/support/tickets and returns 429 with Retry-After for excess requests", async () => {
    const statuses: number[] = [];
    let lastBlockedBody: { error?: { code?: string } } | null = null;
    let retryAfterHeader: string | undefined;

    for (let i = 0; i < 25; i += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/support/tickets",
        headers: {
          authorization: "Bearer token_rl_1"
        },
        payload: {
          type: "SUPPORT",
          subject: `Rate limit check #${i}`,
          message: "Verifying rate-limiting protection under burst traffic."
        }
      });

      statuses.push(response.statusCode);
      if (response.statusCode === 429) {
        lastBlockedBody = response.json();
        const headerVal = response.headers["retry-after"];
        retryAfterHeader =
          typeof headerVal === "string" ? headerVal : undefined;
      }
    }

    expect(statuses.slice(0, 15).every((code) => code === 201)).toBe(true);
    expect(statuses.slice(15).every((code) => code === 429)).toBe(true);
    expect(retryAfterHeader).toBeDefined();
    expect(lastBlockedBody?.error?.code).toBe("RATE_LIMIT_EXCEEDED");
  });

  it("includes hardened Helmet HTTP security headers on API responses", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/health"
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["x-frame-options"]).toBe("DENY");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin"
    );
    expect(response.headers["strict-transport-security"]).toContain(
      "max-age=63072000"
    );
  });

  it("handles concurrent burst load reliably across 25 simultaneous requests", async () => {
    const responses = await Promise.all(
      Array.from({ length: 25 }, () =>
        app.inject({
          method: "GET",
          url: "/api/v1/health"
        })
      )
    );

    expect(responses.every((res) => res.statusCode === 200)).toBe(true);
  });
});
