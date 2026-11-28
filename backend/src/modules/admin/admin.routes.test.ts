import type { ClubStatus, EventStatus, PrismaClient } from "@prisma/client";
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
import type {
  SupportTicketStatus,
  SupportTicketType
} from "../support/support.types.js";
import { registerAdminRoutes } from "./admin.routes.js";

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const createInMemoryAdminPrisma = () => {
  const users = new Map([
    [
      "user_std",
      {
        id: "user_std",
        clerkUserId: "clerk_std",
        email: "player@example.com",
        role: "USER" as const,
        username: "player_one"
      }
    ],
    [
      "user_admin",
      {
        id: "user_admin",
        clerkUserId: "clerk_admin",
        email: "admin@rallies.gg",
        role: "PLATFORM_ADMIN" as const,
        username: "platform_admin"
      }
    ]
  ]);

  const tickets = new Map<
    string,
    {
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
    }
  >([
    [
      "ticket_1",
      {
        id: "ticket_1",
        createdById: "user_std",
        type: "SUPPORT",
        title: "Club logo failed to load",
        description: "My club image returns 404 after save.",
        status: "OPEN",
        answer: null,
        answeredById: null,
        answeredAt: null,
        createdAt: new Date("2026-11-28T10:00:00.000Z"),
        updatedAt: new Date("2026-11-28T10:00:00.000Z")
      }
    ]
  ]);

  const clubs = new Map<
    string,
    {
      id: string;
      name: string;
      slug: string;
      city: string | null;
      state: string | null;
      status: ClubStatus;
      updatedAt: Date;
    }
  >([
    [
      "club_spam_1",
      {
        id: "club_spam_1",
        name: "Spam Club São Paulo",
        slug: "spam-club-sp",
        city: "São Paulo",
        state: "SP",
        status: "ACTIVE",
        updatedAt: new Date("2026-11-28T10:00:00.000Z")
      }
    ]
  ]);

  const events = new Map<
    string,
    {
      id: string;
      title: string;
      city: string | null;
      state: string | null;
      status: EventStatus;
      updatedAt: Date;
    }
  >([
    [
      "event_spam_1",
      {
        id: "event_spam_1",
        title: "Promo Tournament Fake",
        city: "Curitiba",
        state: "PR",
        status: "PUBLISHED",
        updatedAt: new Date("2026-11-28T10:00:00.000Z")
      }
    ]
  ]);

  const ledgerEntries = [
    {
      id: "ledger_1",
      walletId: "wallet_std",
      type: "CREDIT" as const,
      amount: 100,
      referenceType: "STRIPE_CHECKOUT",
      referenceId: "cs_123",
      description: "Starter coin pack",
      createdAt: new Date("2026-11-28T09:00:00.000Z"),
      wallet: {
        userId: "user_std",
        user: { email: "player@example.com" }
      }
    }
  ];

  const auditLogs: Array<{
    id: string;
    actorUserId: string;
    action: string;
    entityType: string;
    entityId: string;
    reason: string | null;
    metadata: unknown;
    createdAt: Date;
  }> = [];

  let auditSeq = 0;

  const client = {
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(client),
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
            return {
              id: u.id,
              clerkUserId: u.clerkUserId,
              email: u.email,
              role: u.role,
              profile: { username: u.username }
            };
          }
        }
        return null;
      }
    },
    supportTicket: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        tickets.get(where.id) ?? null,
      findMany: async ({
        where,
        skip,
        take
      }: {
        where: { status?: SupportTicketStatus; type?: SupportTicketType };
        skip?: number;
        take?: number;
      }) => {
        const list = Array.from(tickets.values())
          .filter(
            (t) =>
              (!where.status || t.status === where.status) &&
              (!where.type || t.type === where.type)
          )
          .map((t) => {
            const creator = users.get(t.createdById);
            return {
              ...t,
              createdBy: creator
                ? { email: creator.email, profile: { username: creator.username } }
                : null
            };
          });
        const start = skip ?? 0;
        return list.slice(start, take ? start + take : undefined);
      },
      count: async ({
        where
      }: {
        where: { status?: SupportTicketStatus; type?: SupportTicketType };
      }) =>
        Array.from(tickets.values()).filter(
          (t) =>
            (!where.status || t.status === where.status) &&
            (!where.type || t.type === where.type)
        ).length,
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: {
          status: SupportTicketStatus;
          answeredById: string;
          answer?: string;
          answeredAt?: Date;
        };
      }) => {
        const existing = tickets.get(where.id);
        if (!existing) throw new Error("Not found");
        const updated = {
          ...existing,
          status: data.status,
          answeredById: data.answeredById,
          answer: data.answer ?? existing.answer,
          answeredAt: data.answeredAt ?? existing.answeredAt,
          updatedAt: new Date()
        };
        tickets.set(where.id, updated);
        const creator = users.get(updated.createdById);
        return {
          ...updated,
          createdBy: creator
            ? { email: creator.email, profile: { username: creator.username } }
            : null
        };
      }
    },
    club: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        clubs.get(where.id) ?? null,
      findMany: async ({
        where,
        skip,
        take
      }: {
        where: { OR?: Array<Record<string, { contains?: string }>> };
        skip?: number;
        take?: number;
      }) => {
        const query = where?.OR?.[0]?.name?.contains?.toLowerCase();
        const rows = Array.from(clubs.values()).filter(
          (c) =>
            !query ||
            c.name.toLowerCase().includes(query) ||
            (c.city?.toLowerCase().includes(query) ?? false)
        );
        const start = skip ?? 0;
        return rows.slice(start, take ? start + take : undefined);
      },
      count: async () => clubs.size,
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: { status: ClubStatus };
      }) => {
        const c = clubs.get(where.id)!;
        const updated = { ...c, status: data.status, updatedAt: new Date() };
        clubs.set(where.id, updated);
        return updated;
      }
    },
    event: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        events.get(where.id) ?? null,
      findMany: async () => Array.from(events.values()),
      count: async () => events.size,
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: { status: EventStatus };
      }) => {
        const e = events.get(where.id)!;
        const updated = { ...e, status: data.status, updatedAt: new Date() };
        events.set(where.id, updated);
        return updated;
      }
    },
    ledgerEntry: {
      findMany: async () => ledgerEntries,
      count: async () => ledgerEntries.length
    },
    adminAuditLog: {
      create: async ({
        data
      }: {
        data: {
          actorUserId: string;
          action: string;
          entityType: string;
          entityId: string;
          reason: string | null;
          metadata: unknown;
        };
      }) => {
        auditSeq += 1;
        const record = {
          id: `audit_${auditSeq}`,
          actorUserId: data.actorUserId,
          action: data.action,
          entityType: data.entityType,
          entityId: data.entityId,
          reason: data.reason,
          metadata: data.metadata,
          createdAt: new Date()
        };
        auditLogs.unshift(record);
        return {
          ...record,
          actorUser: { email: users.get(data.actorUserId)?.email ?? null }
        };
      },
      findMany: async () =>
        auditLogs.map((row) => ({
          ...row,
          actorUser: { email: users.get(row.actorUserId)?.email ?? null }
        })),
      count: async () => auditLogs.length
    }
  };

  return { prisma: client as unknown as PrismaClient, clubs, events, auditLogs };
};

describe("Admin RBAC & Moderation routes", () => {
  let app: ReturnType<typeof Fastify>;
  let store: ReturnType<typeof createInMemoryAdminPrisma>;

  beforeEach(async () => {
    store = createInMemoryAdminPrisma();
    app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);

    app.decorate("config", testEnv);
    app.decorate("prisma", store.prisma);

    await app.register(authPlugin, {
      verifyAuthToken: async (token: string) => {
        if (token === "token_std") return { sub: "clerk_std" };
        if (token === "token_admin") return { sub: "clerk_admin" };
        throw new Error("Invalid token");
      }
    });
    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(registerAdminRoutes, { prefix: "/api/v1/admin" });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("rejects standard users (and forged headers) with 403 Forbidden across all /api/v1/admin endpoints", async () => {
    const forgedHeaders = {
      authorization: "Bearer token_std",
      "x-role": "PLATFORM_ADMIN"
    };

    const ticketsRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/tickets",
      headers: forgedHeaders
    });
    expect(ticketsRes.statusCode).toBe(403);

    const updateRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/tickets/ticket_1",
      headers: forgedHeaders,
      payload: { status: "ANSWERED" }
    });
    expect(updateRes.statusCode).toBe(403);

    const moderateRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/moderate",
      headers: forgedHeaders,
      payload: {
        entityType: "CLUB",
        entityId: "club_spam_1",
        action: "ARCHIVE",
        reason: "Privilege escalation attempt"
      }
    });
    expect(moderateRes.statusCode).toBe(403);

    const auditRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/ledger-audit",
      headers: forgedHeaders
    });
    expect(auditRes.statusCode).toBe(403);
  });

  it("allows PLATFORM_ADMIN to list/update tickets, moderate clubs & events with audit trail, and inspect ledger logs", async () => {
    const infoSpy = vi.spyOn(app.log, "info");
    const adminHeaders = { authorization: "Bearer token_admin" };

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/tickets",
      headers: adminHeaders
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json();
    expect(listBody.total).toBe(1);
    expect(listBody.items[0].creatorEmail).toBe("player@example.com");

    const updateRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/tickets/ticket_1",
      headers: adminHeaders,
      payload: {
        status: "ANSWERED",
        adminNote: "<b>Cleared CDN cache</b> and restored logo."
      }
    });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.json().status).toBe("ANSWERED");
    expect(updateRes.json().adminNote).toBe("Cleared CDN cache and restored logo.");

    const modClubRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/moderate",
      headers: adminHeaders,
      payload: {
        entityType: "CLUB",
        entityId: "club_spam_1",
        action: "ARCHIVE",
        reason: "Reported duplicate spam club"
      }
    });
    expect(modClubRes.statusCode).toBe(200);
    expect(modClubRes.json().newStatus).toBe("ARCHIVED");
    expect(store.clubs.get("club_spam_1")?.status).toBe("ARCHIVED");

    const modEventRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/moderate",
      headers: adminHeaders,
      payload: {
        entityType: "EVENT",
        entityId: "event_spam_1",
        action: "ARCHIVE",
        reason: "Fake prize listing"
      }
    });
    expect(modEventRes.statusCode).toBe(200);
    expect(modEventRes.json().newStatus).toBe("ARCHIVED");

    const searchRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/moderation/entities?entityType=CLUB&query=São",
      headers: adminHeaders
    });
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.json().items).toHaveLength(1);

    const auditRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/ledger-audit",
      headers: adminHeaders
    });
    expect(auditRes.statusCode).toBe(200);
    const auditBody = auditRes.json();
    expect(auditBody.ledgerEntries).toHaveLength(1);
    expect(auditBody.auditLogs).toHaveLength(3);
    expect(auditBody.auditLogs[0].actorUserId).toBe("user_admin");

    expect(infoSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: "user_admin",
        entityType: "CLUB",
        entityId: "club_spam_1"
      }),
      "admin_entity_moderated"
    );
  });
});
