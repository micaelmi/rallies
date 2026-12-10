import type { PrismaClient } from "@prisma/client";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider
} from "fastify-type-provider-zod";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppEnv } from "../../config/env.js";
import { authPlugin } from "../../plugins/auth.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { localeContextPlugin } from "../../plugins/locale-context.js";
import { registerNotificationsRoutes } from "./notifications.routes.js";
import type {
  NotificationActionStatus,
  NotificationType
} from "./notifications.types.js";

type StoredUser = {
  id: string;
  clerkUserId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  username: string | null;
};

type StoredNotification = {
  id: string;
  userId: string;
  actorUserId: string | null;
  type: NotificationType;
  actionStatus: NotificationActionStatus;
  entityType: string | null;
  entityId: string | null;
  dedupeKey: string | null;
  payload: Record<string, unknown>;
  readAt: Date | null;
  actedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const createInMemoryPrisma = () => {
  const users = new Map<string, StoredUser>();
  const notifications: StoredNotification[] = [];

  const hydrate = (row: StoredNotification) => {
    const actor = row.actorUserId ? users.get(row.actorUserId) ?? null : null;
    return {
      ...row,
      actor: actor
        ? {
            id: actor.id,
            firstName: actor.firstName,
            lastName: actor.lastName,
            fullName: actor.fullName,
            avatarUrl: actor.avatarUrl,
            profile: actor.username ? { username: actor.username } : null
          }
        : null
    };
  };

  const matchesWhere = (
    row: StoredNotification,
    where: {
      id?: string;
      userId?: string;
      readAt?: null;
    }
  ) => {
    if (where.id !== undefined && row.id !== where.id) return false;
    if (where.userId !== undefined && row.userId !== where.userId) return false;
    if (where.readAt === null && row.readAt !== null) return false;
    return true;
  };

  const prismaMock = {
    user: {
      findUnique: async ({
        where
      }: {
        where: { id?: string; clerkUserId?: string };
      }) => {
        for (const user of users.values()) {
          if (
            (where.id && user.id === where.id) ||
            (where.clerkUserId && user.clerkUserId === where.clerkUserId)
          ) {
            return {
              ...user,
              profile: user.username ? { username: user.username } : null
            };
          }
        }
        return null;
      }
    },
    notification: {
      findMany: async ({
        where,
        skip = 0,
        take = 20
      }: {
        where: { userId: string; readAt?: null };
        skip?: number;
        take?: number;
      }) => {
        return notifications
          .filter((row) => matchesWhere(row, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take)
          .map(hydrate);
      },
      count: async ({
        where
      }: {
        where: { userId: string; readAt?: null };
      }) => notifications.filter((row) => matchesWhere(row, where)).length,
      findFirst: async ({
        where
      }: {
        where: { id: string; userId: string };
      }) => {
        const found = notifications.find((row) => matchesWhere(row, where));
        return found ? hydrate(found) : null;
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: { readAt?: Date };
      }) => {
        const found = notifications.find((row) => row.id === where.id);
        if (!found) {
          throw new Error("Not found");
        }
        if (data.readAt !== undefined) {
          found.readAt = data.readAt;
          found.updatedAt = new Date();
        }
        return hydrate(found);
      },
      updateMany: async ({
        where,
        data
      }: {
        where: { userId: string; readAt?: null };
        data: { readAt?: Date };
      }) => {
        let count = 0;
        for (const row of notifications) {
          if (matchesWhere(row, where)) {
            if (data.readAt !== undefined) {
              row.readAt = data.readAt;
              row.updatedAt = new Date();
            }
            count += 1;
          }
        }
        return { count };
      },
      deleteMany: async ({
        where
      }: {
        where: { id: string; userId: string };
      }) => {
        const before = notifications.length;
        for (let i = notifications.length - 1; i >= 0; i -= 1) {
          if (matchesWhere(notifications[i]!, where)) {
            notifications.splice(i, 1);
          }
        }
        return { count: before - notifications.length };
      }
    }
  };

  return {
    prisma: prismaMock as unknown as PrismaClient,
    seedUser: (user: StoredUser) => users.set(user.id, user),
    seedNotification: (item: StoredNotification) => notifications.push(item)
  };
};

describe("Notifications routes integration", () => {
  let app: ReturnType<typeof Fastify>;
  let db: ReturnType<typeof createInMemoryPrisma>;

  beforeEach(async () => {
    db = createInMemoryPrisma();
    db.seedUser({
      id: "user_1",
      clerkUserId: "clerk_1",
      email: "user1@example.com",
      firstName: "Micael",
      lastName: "Inacio",
      fullName: "Micael Inacio",
      avatarUrl: null,
      username: "micael"
    });
    db.seedUser({
      id: "user_2",
      clerkUserId: "clerk_2",
      email: "user2@example.com",
      firstName: "Hugo",
      lastName: "Calderano",
      fullName: "Hugo Calderano",
      avatarUrl: null,
      username: "hugo"
    });

    db.seedNotification({
      id: "notif_unread",
      userId: "user_1",
      actorUserId: "user_2",
      type: "LEAGUE_PLAYER_INVITE",
      actionStatus: "PENDING",
      entityType: "LEAGUE_PLAYER_INVITE",
      entityId: "inv_1",
      dedupeKey: "league_invite:inv_1",
      payload: {
        inviteId: "inv_1",
        leagueName: "Liga Nipo",
        leagueSlug: "liga-nipo",
        playerName: "Micael I."
      },
      readAt: null,
      actedAt: null,
      createdAt: new Date("2026-12-10T10:00:00.000Z"),
      updatedAt: new Date("2026-12-10T10:00:00.000Z")
    });

    db.seedNotification({
      id: "notif_read",
      userId: "user_1",
      actorUserId: "user_2",
      type: "NEW_FOLLOWER",
      actionStatus: "NONE",
      entityType: "USER_FOLLOW",
      entityId: "user_2",
      dedupeKey: "follow:user_2->user_1",
      payload: { targetUsername: "micael" },
      readAt: new Date("2026-12-09T12:00:00.000Z"),
      actedAt: null,
      createdAt: new Date("2026-12-09T11:00:00.000Z"),
      updatedAt: new Date("2026-12-09T12:00:00.000Z")
    });

    db.seedNotification({
      id: "notif_other_user",
      userId: "user_2",
      actorUserId: "user_1",
      type: "NEW_FOLLOWER",
      actionStatus: "NONE",
      entityType: "USER_FOLLOW",
      entityId: "user_1",
      dedupeKey: "follow:user_1->user_2",
      payload: { targetUsername: "hugo" },
      readAt: null,
      actedAt: null,
      createdAt: new Date("2026-12-10T11:00:00.000Z"),
      updatedAt: new Date("2026-12-10T11:00:00.000Z")
    });

    app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.decorate("config", testEnv);
    app.decorate("prisma", db.prisma);

    await app.register(authPlugin, {
      verifyAuthToken: async (token: string) => {
        if (token === "token_user_1") return { sub: "clerk_1" };
        if (token === "token_user_2") return { sub: "clerk_2" };
        throw new Error("Invalid token");
      },
      fetchClerkUserEmail: async () => null
    });
    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(registerNotificationsRoutes, {
      prefix: "/api/v1/notifications"
    });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/notifications"
    });
    expect(res.statusCode).toBe(401);

    const unreadRes = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/unread-count"
    });
    expect(unreadRes.statusCode).toBe(401);
  });

  it("lists notifications with unreadOnly=true/false and isolates per user", async () => {
    const allRes = await app.inject({
      method: "GET",
      url: "/api/v1/notifications?unreadOnly=false",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(allRes.statusCode).toBe(200);
    expect(allRes.json()).toMatchObject({
      unreadCount: 1,
      total: 2,
      page: 1,
      limit: 20
    });
    expect(allRes.json().items).toHaveLength(2);
    expect(allRes.json().items[0].id).toBe("notif_unread");
    expect(allRes.json().items[0].actor).toMatchObject({
      username: "hugo",
      fullName: "Hugo Calderano"
    });

    const unreadOnlyRes = await app.inject({
      method: "GET",
      url: "/api/v1/notifications?unreadOnly=true",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(unreadOnlyRes.statusCode).toBe(200);
    expect(unreadOnlyRes.json().items).toHaveLength(1);
    expect(unreadOnlyRes.json().items[0].id).toBe("notif_unread");

    const countRes = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/unread-count",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(countRes.statusCode).toBe(200);
    expect(countRes.json()).toEqual({ unreadCount: 1 });
  });

  it("marks individual and all notifications read and enforces ownership on read/delete", async () => {
    const forbiddenRead = await app.inject({
      method: "PATCH",
      url: "/api/v1/notifications/notif_other_user/read",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(forbiddenRead.statusCode).toBe(404);

    const markOne = await app.inject({
      method: "PATCH",
      url: "/api/v1/notifications/notif_unread/read",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(markOne.statusCode).toBe(200);
    expect(markOne.json().readAt).not.toBeNull();

    const unreadAfterOne = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/unread-count",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(unreadAfterOne.json()).toEqual({ unreadCount: 0 });

    const forbiddenDelete = await app.inject({
      method: "DELETE",
      url: "/api/v1/notifications/notif_other_user",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(forbiddenDelete.statusCode).toBe(404);

    const deleted = await app.inject({
      method: "DELETE",
      url: "/api/v1/notifications/notif_read",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(deleted.statusCode).toBe(200);
    expect(deleted.json()).toEqual({ deleted: true });

    const markAllUser2 = await app.inject({
      method: "POST",
      url: "/api/v1/notifications/read-all",
      headers: { authorization: "Bearer token_user_2" }
    });
    expect(markAllUser2.statusCode).toBe(200);
    expect(markAllUser2.json()).toEqual({ updatedCount: 1 });
  });
});
