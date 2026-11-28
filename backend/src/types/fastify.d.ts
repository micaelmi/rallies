import type { PrismaClient } from "@prisma/client";
import type { preHandlerHookHandler } from "fastify";
import type { AppEnv } from "../config/env.js";
import type { SupportedLocale } from "../shared/i18n/locale-context.js";

export type AuthUser = {
  userId: string;
  clerkUserId: string;
  role?: "USER" | "PLATFORM_ADMIN";
};

declare module "fastify" {
  interface FastifyInstance {
    config: AppEnv;
    prisma: PrismaClient;
    requireAuth: preHandlerHookHandler;
    optionalAuth: preHandlerHookHandler;
    requirePlatformAdmin: preHandlerHookHandler;
    authenticateToken: (token: string) => Promise<AuthUser>;
  }

  interface FastifyRequest {
    locale: SupportedLocale;
    rawBody?: string | Buffer;
    authUser?: AuthUser;
  }
}
