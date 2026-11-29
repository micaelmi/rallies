import type { PrismaClient } from "@prisma/client";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider
} from "fastify-type-provider-zod";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppEnv } from "../../config/env.js";
import { authPlugin } from "../../plugins/auth.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { localeContextPlugin } from "../../plugins/locale-context.js";
import { registerSupportRoutes } from "./support.routes.js";
import type {
  SupportTicketRecord,
  SupportTicketStatus,
  SupportTicketType
} from "./support.types.js";

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const createInMemorySupportPrisma = () => {
  const users = new Map([
    [
      "user_1",
      {
        id: "user_1",
        clerkUserId: "clerk_1",
        email: "hugo@example.com",
        role: "USER" as const
      }
    ],
    [
      "user_2",
      {
        id: "user_2",
        clerkUserId: "clerk_2",
        email: "bruna@example.com",
        role: "USER" as const
      }
    ]
  ]);

  const tickets: Array<{
    id: string;
    createdById: string;
    type: SupportTicketType;
    title: string;
    description: string;
    status: SupportTicketStatus;
    answer: string | null;
    answeredById: string | null;
    answeredAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  let seq = 0;

  const client = {
    user: {
      findUnique: async ({
        where
      }: {
        where: { id?: string; clerkUserId?: string };
      }) => {
        for (const u of users.values()) {
          if (
            (where.id && u.id === where.id) ||
            (where.clerkUserId && u.clerkUserId === where.clerkUserId)
          ) {
            return { ...u, profile: null };
          }
        }
        return null;
      }
    },
    supportTicket: {
      create: async ({
        data
      }: {
        data: {
          createdById: string;
          type: SupportTicketType;
          title: string;
          description: string;
        };
      }) => {
        seq += 1;
        const now = new Date();
        const row = {
          id: `ticket_${seq}`,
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
        tickets.unshift(row);
        return row;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        tickets.find((row) => row.id === where.id) ?? null,
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: Partial<(typeof tickets)[number]>;
      }) => {
        const idx = tickets.findIndex((row) => row.id === where.id);
        if (idx === -1) throw new Error("Not found");
        const existing = tickets[idx]!;
        const updated = {
          ...existing,
          ...data,
          updatedAt: new Date()
        };
        tickets[idx] = updated;
        return updated;
      },
      findMany: async ({
        where,
        skip,
        take
      }: {
        where: {
          createdById?: string;
          status?: SupportTicketStatus | { not?: SupportTicketStatus };
        };
        skip?: number;
        take?: number;
      }) => {
        const filtered = tickets.filter((row) => {
          if (where.createdById && row.createdById !== where.createdById) {
            return false;
          }
          if (typeof where.status === "string" && row.status !== where.status) {
            return false;
          }
          if (
            where.status &&
            typeof where.status === "object" &&
            where.status.not &&
            row.status === where.status.not
          ) {
            return false;
          }
          return true;
        });
        const start = skip ?? 0;
        const end = take ? start + take : undefined;
        return filtered.slice(start, end);
      },
      count: async ({
        where
      }: {
        where: {
          createdById?: string;
          status?: SupportTicketStatus | { not?: SupportTicketStatus };
        };
      }) =>
        tickets.filter((row) => {
          if (where.createdById && row.createdById !== where.createdById) {
            return false;
          }
          if (typeof where.status === "string" && row.status !== where.status) {
            return false;
          }
          if (
            where.status &&
            typeof where.status === "object" &&
            where.status.not &&
            row.status === where.status.not
          ) {
            return false;
          }
          return true;
        }).length
    }
  };

  return { prisma: client as unknown as PrismaClient, tickets };
};

describe("Support module routes", () => {
  let app: ReturnType<typeof Fastify>;
  let store: ReturnType<typeof createInMemorySupportPrisma>;
  let hookSpy: ReturnType<typeof vi.fn<(ticket: SupportTicketRecord) => void>>;

  beforeEach(async () => {
    store = createInMemorySupportPrisma();
    hookSpy = vi.fn();
    app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);

    app.decorate("config", testEnv);
    app.decorate("prisma", store.prisma);

    await app.register(authPlugin, {
      verifyAuthToken: async (token: string) => {
        if (token === "token_user_1") return { sub: "clerk_1" };
        if (token === "token_user_2") return { sub: "clerk_2" };
        throw new Error("Invalid token");
      }
    });
    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(registerSupportRoutes, {
      prefix: "/api/v1/support",
      notificationHook: hookSpy
    });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("rejects unauthenticated requests to /api/v1/support/tickets", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/support/tickets",
      payload: {
        type: "SUPPORT",
        subject: "Cannot start scoreboard",
        message: "I get a network warning when starting doubles."
      }
    });
    expect(createRes.statusCode).toBe(401);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/support/tickets/my"
    });
    expect(listRes.statusCode).toBe(401);
  });

  it("sanitizes XSS tags, persists ticket for user, triggers notification hook, and lists user tickets", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/support/tickets",
      headers: {
        authorization: "Bearer token_user_1"
      },
      payload: {
        type: "FEEDBACK",
        subject: "<script>alert('xss')</script>Scoreboard undo shortcut",
        message: "<b>Hello</b> team, <img src=x onerror=alert(1)>love the touch UI!"
      }
    });

    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();
    expect(created.subject).toBe("Scoreboard undo shortcut");
    expect(created.message).toBe("Hello team, love the touch UI!");
    expect(created.status).toBe("OPEN");
    expect(hookSpy).toHaveBeenCalledTimes(1);

    await app.inject({
      method: "POST",
      url: "/api/v1/support/tickets",
      headers: {
        authorization: "Bearer token_user_2"
      },
      payload: {
        type: "SUGGESTION",
        subject: "Tournament brackets",
        message: "Please add Swiss tournament brackets for clubs."
      }
    });

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/support/tickets/my",
      headers: {
        authorization: "Bearer token_user_1"
      }
    });

    expect(listRes.statusCode).toBe(200);
    const body = listRes.json();
    expect(body.total).toBe(1);
    expect(body.items).toHaveLength(1);
    expect(body.items[0].id).toBe(created.id);
    expect(body.items[0].subject).toBe("Scoreboard undo shortcut");
  });

  it("rejects payloads whose content becomes too short after XSS sanitization", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/support/tickets",
      headers: {
        authorization: "Bearer token_user_1"
      },
      payload: {
        type: "SUPPORT",
        subject: "<script>alert(1)</script>",
        message: "<style>body{display:none}</style><p>hi</p>"
      }
    });

    expect(res.statusCode).toBe(400);
  });

  it("allows creator to unsend/cancel their ticket, hides it from /tickets/my, and rejects non-creators", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/support/tickets",
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        type: "SUPPORT",
        subject: "Cancelable support ticket",
        message: "Please disregard if I manage to unsend this request."
      }
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();

    const forbiddenRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/support/tickets/${created.id}`,
      headers: { authorization: "Bearer token_user_2" }
    });
    expect(forbiddenRes.statusCode).toBe(403);

    const cancelRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/support/tickets/${created.id}`,
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().status).toBe("CANCELLED");

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/support/tickets/my",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().items).toHaveLength(0);
    expect(store.tickets[0]?.status).toBe("CANCELLED");
  });
});
