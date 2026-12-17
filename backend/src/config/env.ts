import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(3344),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.string().min(1),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).optional(),
  DB_POOL_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).optional(),
  REDIS_URL: z.string().min(1).optional(),
  SWAGGER_BASE_URL: z.url().optional(),
  FRONTEND_URL: z.url().optional(),
  CORS_ORIGIN: z.string().min(1).optional(),
  CLERK_SECRET_KEY: z.string().min(1).optional(),
  CLERK_JWT_KEY: z.string().min(1).optional(),
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().min(1).optional(),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  STRIPE_PRICE_ID_STARTER: z.string().min(1).optional(),
  STRIPE_PRICE_ID_PRO: z.string().min(1).optional(),
  STRIPE_PRICE_ID_ORGANIZER: z.string().min(1).optional(),
  STRIPE_PRICE_ID_CLUB_PASS: z.string().min(1).optional(),
  UPLOADTHING_TOKEN: z.string().min(1).optional()
});

export type AppEnv = z.infer<typeof envSchema>;
