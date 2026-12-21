import type { FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import sensible from "@fastify/sensible";
import websocket from "@fastify/websocket";
import rawBody from "fastify-raw-body";
import type { AppEnv } from "../config/env.js";
import { authPlugin } from "./auth.js";
import { errorHandlerPlugin } from "./error-handler.js";
import { localeContextPlugin } from "./locale-context.js";
import { prismaPlugin } from "./prisma.js";
import { rateLimitPlugin } from "./rate-limit.js";
import { swaggerPlugin } from "./swagger.js";

export const registerPlugins = async (
  app: FastifyInstance,
  env: AppEnv
): Promise<void> => {
  app.decorate("config", env);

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

  const corsOrigin = env.CORS_ORIGIN
    ? env.CORS_ORIGIN.split(",")
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0)
    : true;

  await app.register(cors, {
    origin: corsOrigin,
    exposedHeaders: ["Retry-After"],
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  });

  await app.register(rateLimitPlugin);

  await app.register(rawBody, {
    field: "rawBody",
    global: false,
    encoding: "utf8",
    runFirst: true
  });

  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: 1,
      fields: 5
    }
  });

  await app.register(sensible);
  await app.register(websocket, {
    options: {
      maxPayload: 4096
    }
  });
  await app.register(swaggerPlugin);
  await app.register(prismaPlugin);
  await app.register(authPlugin);
  await app.register(localeContextPlugin);
  await app.register(errorHandlerPlugin);
};
