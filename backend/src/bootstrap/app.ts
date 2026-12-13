import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider
} from "fastify-type-provider-zod";
import { envSchema } from "../config/env.js";
import { registerPlugins } from "../plugins/index.js";
import { registerRoutes } from "../plugins/routes.js";

const LOG_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "headers.authorization",
  "headers.cookie",
  "*.password",
  "*.secret",
  "*.token",
  "*.stripeSignature",
  "*.clerkSecretKey"
];

export const buildApp = async () => {
  const env = envSchema.parse(process.env);

  const app = Fastify({
    trustProxy: true,
    genReqId: (req) => {
      const incoming = req.headers["x-request-id"];
      if (
        typeof incoming === "string" &&
        incoming.trim().length > 0 &&
        incoming.length <= 128
      ) {
        return incoming.trim();
      }
      return randomUUID();
    },
    logger:
      env.NODE_ENV === "development"
        ? {
            level: env.LOG_LEVEL,
            redact: { paths: LOG_REDACT_PATHS, censor: "[REDACTED]" },
            transport: {
              target: "pino-pretty",
              options: {
                colorize: true,
                translateTime: "SYS:standard"
              }
            }
          }
        : {
            level: env.LOG_LEVEL,
            redact: { paths: LOG_REDACT_PATHS, censor: "[REDACTED]" }
          }
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await registerPlugins(app, env);
  await registerRoutes(app);

  return app;
};
