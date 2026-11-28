import fp from "fastify-plugin";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const parsePoolOverridesFromUrl = (
  connectionString: string,
  fallbackMax: number,
  fallbackTimeoutMs: number
): { max: number; connectionTimeoutMillis: number } => {
  try {
    const parsed = new URL(connectionString);
    const limitParam = Number(parsed.searchParams.get("connection_limit"));
    const timeoutSeconds = Number(parsed.searchParams.get("pool_timeout"));

    const max =
      Number.isInteger(limitParam) && limitParam > 0 && limitParam <= 100
        ? limitParam
        : fallbackMax;
    const connectionTimeoutMillis =
      Number.isFinite(timeoutSeconds) && timeoutSeconds > 0
        ? Math.round(timeoutSeconds * 1000)
        : fallbackTimeoutMs;

    return { max, connectionTimeoutMillis };
  } catch {
    return { max: fallbackMax, connectionTimeoutMillis: fallbackTimeoutMs };
  }
};

export const prismaPlugin = fp(async (app) => {
  const { max, connectionTimeoutMillis } = parsePoolOverridesFromUrl(
    app.config.DATABASE_URL,
    app.config.DB_POOL_MAX ?? 15,
    app.config.DB_POOL_TIMEOUT_MS ?? 10000
  );

  const adapter = new PrismaPg({
    connectionString: app.config.DATABASE_URL,
    max,
    connectionTimeoutMillis,
    idleTimeoutMillis: 30_000
  });

  const prisma = new PrismaClient({ adapter });

  await prisma.$connect();

  app.decorate("prisma", prisma);

  app.addHook("onClose", async () => {
    await prisma.$disconnect();
  });
});
