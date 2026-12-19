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
import { registerWalletRoutes } from "../wallet/wallet.routes.js";
import type { LedgerEntryType } from "../wallet/wallet.types.js";
import { registerEventsRoutes } from "./events.routes.js";
import {
  EVENT_BOOST_COST,
  EVENT_PUBLISH_COST,
  type EventStatus
} from "./events.types.js";

type StoredUser = {
  id: string;
  clerkUserId: string;
  email: string;
  role?: "USER" | "PLATFORM_ADMIN";
};

type StoredWallet = {
  id: string;
  userId: string;
  currentBalance: number;
  createdAt: Date;
  updatedAt: Date;
};

type StoredLedgerEntry = {
  id: string;
  walletId: string;
  type: LedgerEntryType;
  amount: number;
  referenceType: string | null;
  referenceId: string | null;
  description: string | null;
  createdAt: Date;
};

type StoredEventTag = {
  id: string;
  slug: string;
  labelEn: string;
  labelPtBr: string;
  sortOrder: number;
  isActive: boolean;
};

type StoredEvent = {
  id: string;
  clubId: string | null;
  title: string;
  description: string;
  imageUrl: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  address: string;
  mapsUrl: string | null;
  externalUrl: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  whatsappEnabled: boolean;
  whatsappDefaultMessage: string | null;
  startAt: Date;
  endAt: Date;
  registrationUrl: string | null;
  tagIds: string[];
  createdById: string;
  status: EventStatus;
  publishedAt: Date | null;
  publishedStartAt: Date | null;
  publishedEndAt: Date | null;
  isBoosted: boolean;
  boostedUntil: Date | null;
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

const createInMemoryEventsPrisma = () => {
  const users = new Map<string, StoredUser>();
  const wallets = new Map<string, StoredWallet>();
  const entries: StoredLedgerEntry[] = [];
  const events: StoredEvent[] = [];
  const tags: StoredEventTag[] = [
    {
      id: "tag_free",
      slug: "FREE",
      labelEn: "Free Entry",
      labelPtBr: "Entrada Gratuita",
      sortOrder: 1,
      isActive: true
    },
    {
      id: "tag_paid",
      slug: "PAID_REGISTRATION",
      labelEn: "Paid Registration",
      labelPtBr: "Inscrição Paga",
      sortOrder: 2,
      isActive: true
    },
    {
      id: "tag_official",
      slug: "OFFICIAL_TOURNAMENT",
      labelEn: "Official Tournament",
      labelPtBr: "Torneio Oficial",
      sortOrder: 3,
      isActive: true
    },
    {
      id: "tag_community",
      slug: "COMMUNITY_OPEN",
      labelEn: "Community Open",
      labelPtBr: "Aberto à Comunidade",
      sortOrder: 4,
      isActive: true
    },
    {
      id: "tag_prizes",
      slug: "PRIZES_INCLUDED",
      labelEn: "Prizes Included",
      labelPtBr: "Com Premiação",
      sortOrder: 5,
      isActive: true
    },
    {
      id: "tag_watch",
      slug: "COME_TO_WATCH",
      labelEn: "Come to Watch",
      labelPtBr: "Venha Assistir",
      sortOrder: 6,
      isActive: true
    }
  ];

  const toHydratedEvent = (event: StoredEvent) => ({
    ...event,
    tags: event.tagIds
      .map((tagId) => tags.find((tag) => tag.id === tagId))
      .filter((tag): tag is StoredEventTag => Boolean(tag))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((tag) => ({
        tag: {
          id: tag.id,
          slug: tag.slug,
          labelEn: tag.labelEn,
          labelPtBr: tag.labelPtBr,
          sortOrder: tag.sortOrder
        }
      }))
  });

  const matchesLocation = (event: StoredEvent, location: string): boolean => {
    const needle = location.toLowerCase();
    return [event.city, event.state, event.country, event.address].some(
      (field) => field?.toLowerCase().includes(needle)
    );
  };

  type EventWhereClause = {
    status?: EventStatus;
    createdById?: string;
    isBoosted?: boolean;
    title?: { contains: string };
    startAt?: { gt?: Date; lte?: Date };
    endAt?: { gte?: Date; lt?: Date };
    OR?: Array<
      | Record<string, { contains: string }>
      | { boostedUntil?: null | { gt?: Date; lte?: Date } }
    >;
    boostedUntil?: null | { gt?: Date; lte?: Date };
    AND?: EventWhereClause[];
    tags?: { some: { tag: { slug: string; isActive: boolean } } };
  };

  const matchesWhere = (event: StoredEvent, where: EventWhereClause): boolean => {
    if (where.status && event.status !== where.status) return false;
    if (where.createdById && event.createdById !== where.createdById) return false;
    if (where.isBoosted !== undefined && event.isBoosted !== where.isBoosted)
      return false;
    if (where.boostedUntil === null && event.boostedUntil !== null) return false;
    if (
      where.boostedUntil &&
      typeof where.boostedUntil === "object" &&
      "lte" in where.boostedUntil &&
      where.boostedUntil.lte &&
      !(event.boostedUntil !== null && event.boostedUntil.getTime() <= where.boostedUntil.lte.getTime())
    ) {
      return false;
    }
    if (
      where.title?.contains &&
      !event.title.toLowerCase().includes(where.title.contains.toLowerCase())
    ) {
      return false;
    }
    if (where.startAt?.gt && !(event.startAt.getTime() > where.startAt.gt.getTime())) {
      return false;
    }
    if (
      where.startAt?.lte &&
      !(event.startAt.getTime() <= where.startAt.lte.getTime())
    ) {
      return false;
    }
    if (where.endAt?.gte && !(event.endAt.getTime() >= where.endAt.gte.getTime())) {
      return false;
    }
    if (where.endAt?.lt && !(event.endAt.getTime() < where.endAt.lt.getTime())) {
      return false;
    }
    if (where.tags?.some?.tag) {
      const targetSlug = where.tags.some.tag.slug;
      const matched = event.tagIds.some((tagId) => {
        const tag = tags.find((entry) => entry.id === tagId);
        return tag?.slug === targetSlug && tag.isActive;
      });
      if (!matched) return false;
    }
    if (where.OR && where.OR.length > 0) {
      const anyOr = where.OR.some((branch) => {
        if ("city" in branch && branch.city?.contains) {
          return matchesLocation(event, branch.city.contains);
        }
        if ("boostedUntil" in branch) {
          if (branch.boostedUntil === null) return event.boostedUntil === null;
          if (branch.boostedUntil && "gt" in branch.boostedUntil && branch.boostedUntil.gt) {
            return (
              event.boostedUntil !== null &&
              event.boostedUntil.getTime() > branch.boostedUntil.gt.getTime()
            );
          }
        }
        return false;
      });
      if (!anyOr) return false;
    }
    if (where.AND && where.AND.length > 0) {
      return where.AND.every((clause) => matchesWhere(event, clause));
    }
    return true;
  };

  const client = {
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
            return { ...user, profile: null };
          }
        }
        return null;
      }
    },
    wallet: {
      upsert: async ({
        where,
        create
      }: {
        where: { userId: string };
        create: { userId: string; currentBalance: number };
      }) => {
        const existing = wallets.get(where.userId);
        if (existing) return { ...existing };
        const now = new Date();
        const created: StoredWallet = {
          id: `wallet_${wallets.size + 1}`,
          userId: create.userId,
          currentBalance: create.currentBalance,
          createdAt: now,
          updatedAt: now
        };
        wallets.set(where.userId, created);
        return { ...created };
      },
      findUnique: async ({ where }: { where: { userId: string } }) => {
        const wallet = wallets.get(where.userId);
        return wallet ? { ...wallet } : null;
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: { currentBalance: number };
      }) => {
        for (const wallet of wallets.values()) {
          if (wallet.id === where.id) {
            wallet.currentBalance = data.currentBalance;
            wallet.updatedAt = new Date();
            return { ...wallet };
          }
        }
        throw new Error("Wallet not found");
      }
    },
    ledgerEntry: {
      findFirst: async ({
        where
      }: {
        where: {
          walletId: string;
          type?: LedgerEntryType;
          referenceType?: string;
          referenceId?: string;
        };
      }) => {
        const found = entries.find(
          (entry) =>
            entry.walletId === where.walletId &&
            (where.type === undefined || entry.type === where.type) &&
            (where.referenceType === undefined ||
              entry.referenceType === where.referenceType) &&
            (where.referenceId === undefined ||
              entry.referenceId === where.referenceId)
        );
        return found ? { ...found } : null;
      },
      groupBy: async ({ where }: { where: { walletId: string } }) => {
        const totals = new Map<LedgerEntryType, number>();
        for (const entry of entries) {
          if (entry.walletId === where.walletId) {
            totals.set(entry.type, (totals.get(entry.type) ?? 0) + entry.amount);
          }
        }
        return Array.from(totals.entries()).map(([type, amount]) => ({
          type,
          _sum: { amount }
        }));
      },
      create: async ({
        data
      }: {
        data: Omit<StoredLedgerEntry, "id" | "createdAt">;
      }) => {
        const created: StoredLedgerEntry = {
          id: `entry_${entries.length + 1}`,
          ...data,
          createdAt: new Date(Date.now() + entries.length)
        };
        entries.push(created);
        return { ...created };
      }
    },
    eventTag: {
      findMany: async ({
        where
      }: {
        where?: { isActive?: boolean; slug?: { in: string[] } };
      }) => {
        return tags
          .filter((tag) => {
            if (where?.isActive !== undefined && tag.isActive !== where.isActive) {
              return false;
            }
            if (where?.slug?.in && !where.slug.in.includes(tag.slug)) {
              return false;
            }
            return true;
          })
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((tag) => ({
            id: tag.id,
            slug: tag.slug,
            labelEn: tag.labelEn,
            labelPtBr: tag.labelPtBr,
            sortOrder: tag.sortOrder
          }));
      }
    },
    event: {
      create: async ({
        data
      }: {
        data: Omit<
          StoredEvent,
          | "id"
          | "publishedAt"
          | "publishedStartAt"
          | "publishedEndAt"
          | "boostedUntil"
          | "createdAt"
          | "updatedAt"
          | "tagIds"
        > & {
          tags?: { create?: Array<{ tagId: string }> };
        };
      }) => {
        const now = new Date(Date.now() + events.length);
        const { tags: nestedTags, ...rest } = data;
        const created: StoredEvent = {
          id: `event_${events.length + 1}`,
          ...rest,
          tagIds: (nestedTags?.create ?? []).map((entry) => entry.tagId),
          publishedAt: null,
          publishedStartAt: null,
          publishedEndAt: null,
          boostedUntil: null,
          createdAt: now,
          updatedAt: now
        };
        events.push(created);
        return toHydratedEvent(created);
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const found = events.find((e) => e.id === where.id);
        return found ? toHydratedEvent(found) : null;
      },
      findMany: async ({
        where = {},
        skip = 0,
        take = 20
      }: {
        where?: EventWhereClause;
        skip?: number;
        take?: number;
      }) => {
        const filtered = events
          .filter((e) => matchesWhere(e, where))
          .sort((a, b) => {
            if (a.isBoosted !== b.isBoosted) return a.isBoosted ? -1 : 1;
            return a.startAt.getTime() - b.startAt.getTime();
          });

        return filtered.slice(skip, skip + take).map(toHydratedEvent);
      },
      count: async ({ where = {} }: { where?: EventWhereClause }) => {
        return events.filter((e) => matchesWhere(e, where)).length;
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: Partial<StoredEvent> & {
          tags?: { deleteMany?: Record<string, never>; create?: Array<{ tagId: string }> };
        };
      }) => {
        const found = events.find((e) => e.id === where.id);
        if (!found) throw new Error("Event not found");
        const { tags: nestedTags, ...rest } = data;
        Object.assign(found, rest, { updatedAt: new Date() });
        if (nestedTags) {
          found.tagIds = (nestedTags.create ?? []).map((entry) => entry.tagId);
        }
        return toHydratedEvent(found);
      },
      updateMany: async ({
        where = {},
        data
      }: {
        where?: EventWhereClause;
        data: Partial<StoredEvent>;
      }) => {
        let count = 0;
        for (const event of events) {
          if (matchesWhere(event, where)) {
            Object.assign(event, data, { updatedAt: new Date() });
            count += 1;
          }
        }
        return { count };
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = events.findIndex((e) => e.id === where.id);
        if (idx === -1) throw new Error("Event not found");
        const [removed] = events.splice(idx, 1);
        return toHydratedEvent(removed!);
      }
    },
    $queryRaw: vi.fn(async () => [{ id: "locked" }])
  };

  const prisma = {
    ...client,
    $transaction: async <T>(fn: (tx: typeof client) => Promise<T>): Promise<T> =>
      fn(client)
  };

  return {
    prisma: prisma as unknown as PrismaClient,
    seedUser: (user: StoredUser) => users.set(user.id, user),
    seedWalletBalance: (userId: string, balance: number) => {
      const now = new Date();
      const walletId = `wallet_seed_${wallets.size + 1}`;
      wallets.set(userId, {
        id: walletId,
        userId,
        currentBalance: balance,
        createdAt: now,
        updatedAt: now
      });
      if (balance > 0) {
        entries.push({
          id: `entry_seed_${entries.length + 1}`,
          walletId,
          type: "CREDIT",
          amount: balance,
          referenceType: "STRIPE_PURCHASE",
          referenceId: `cs_seed_${entries.length + 1}`,
          description: "Seeded balance",
          createdAt: now
        });
      }
    },
    getEntries: () => entries,
    getEvents: () => events
  };
};

describe("Events discovery & credit spending integration", () => {
  let app: ReturnType<typeof Fastify>;
  let db: ReturnType<typeof createInMemoryEventsPrisma>;

  beforeEach(async () => {
    db = createInMemoryEventsPrisma();
    db.seedUser({ id: "user_1", clerkUserId: "clerk_1", email: "hugo@example.com" });
    db.seedUser({ id: "user_2", clerkUserId: "clerk_2", email: "bruna@example.com" });
    db.seedUser({
      id: "admin_1",
      clerkUserId: "clerk_admin",
      email: "admin@example.com",
      role: "PLATFORM_ADMIN"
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
        if (token === "token_admin") return { sub: "clerk_admin" };
        throw new Error("Invalid token");
      },
      fetchClerkUserEmail: async () => null
    });
    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(registerWalletRoutes, { prefix: "/api/v1/wallet" });
    await app.register(registerEventsRoutes, { prefix: "/api/v1/events" });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  const sampleDraft = (overrides: Record<string, unknown> = {}) => ({
    title: "Sao Paulo Open 2026",
    description: "Regional table tennis tournament with ratings brackets.",
    city: "Sao Paulo",
    state: "SP",
    country: "Brazil",
    address: "Av. Paulista, 1000",
    startDate: "2027-01-10T09:00:00.000Z",
    endDate: "2027-01-11T18:00:00.000Z",
    ...overrides
  });

  it("rejects event draft when endDate precedes startDate with 400 VALIDATION_ERROR", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft({
        startDate: "2026-12-12T09:00:00.000Z",
        endDate: "2026-12-10T18:00:00.000Z"
      })
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("VALIDATION_ERROR");
  });

  it("publishes a draft event and debits exact EVENT_PUBLISH_COST from wallet", async () => {
    db.seedWalletBalance("user_1", 100);

    const draftRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft()
    });
    expect(draftRes.statusCode).toBe(201);
    const draft = draftRes.json();
    expect(draft.status).toBe("DRAFT");

    const publishRes = await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440501" }
    });

    expect(publishRes.statusCode).toBe(200);
    expect(publishRes.json().status).toBe("PUBLISHED");

    const balanceRes = await app.inject({
      method: "GET",
      url: "/api/v1/wallet/balance",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(balanceRes.json().balance).toBe(100 - EVENT_PUBLISH_COST);
  });

  it("rejects publishing when wallet balance is insufficient and leaves event in DRAFT", async () => {
    db.seedWalletBalance("user_1", 10);

    const draftRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft()
    });
    const draft = draftRes.json();

    const publishRes = await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440502" }
    });

    expect(publishRes.statusCode).toBe(409);
    expect(publishRes.json().error.code).toBe("INSUFFICIENT_BALANCE");

    const publicList = await app.inject({
      method: "GET",
      url: "/api/v1/events"
    });
    expect(publicList.json().items).toHaveLength(0);
  });

  it("blocks non-owners from publishing or boosting another user's event with 403", async () => {
    db.seedWalletBalance("user_2", 200);

    const draftRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft()
    });
    const draft = draftRes.json();

    const publishRes = await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/publish`,
      headers: { authorization: "Bearer token_user_2" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440503" }
    });

    expect(publishRes.statusCode).toBe(403);
    expect(publishRes.json().error.code).toBe("UNAUTHORIZED_EVENT_ACTION");

    const user2Balance = await app.inject({
      method: "GET",
      url: "/api/v1/wallet/balance",
      headers: { authorization: "Bearer token_user_2" }
    });
    expect(user2Balance.json().balance).toBe(200);
  });

  it("boosts a published event, debits EVENT_BOOST_COST, and filters discovery by location", async () => {
    expect(EVENT_PUBLISH_COST).toBe(80);
    expect(EVENT_BOOST_COST).toBe(150);
    db.seedWalletBalance("user_1", 600);

    const sp1 = (
      await app.inject({
        method: "POST",
        url: "/api/v1/events",
        headers: { authorization: "Bearer token_user_1" },
        payload: sampleDraft({
          title: "Sao Paulo Earlier",
          startDate: "2027-01-05T09:00:00.000Z",
          endDate: "2027-01-05T18:00:00.000Z"
        })
      })
    ).json();

    const sp2 = (
      await app.inject({
        method: "POST",
        url: "/api/v1/events",
        headers: { authorization: "Bearer token_user_1" },
        payload: sampleDraft({
          title: "Sao Paulo Boosted Later",
          startDate: "2027-01-20T09:00:00.000Z",
          endDate: "2027-01-20T18:00:00.000Z"
        })
      })
    ).json();

    const rio = (
      await app.inject({
        method: "POST",
        url: "/api/v1/events",
        headers: { authorization: "Bearer token_user_1" },
        payload: sampleDraft({
          title: "Rio Open",
          city: "Rio de Janeiro",
          state: "RJ"
        })
      })
    ).json();

    // Draft-only event in Sao Paulo (never published) must stay excluded
    await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft({ title: "Sao Paulo Hidden Draft" })
    });

    await app.inject({
      method: "POST",
      url: `/api/v1/events/${sp1.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440511" }
    });
    await app.inject({
      method: "POST",
      url: `/api/v1/events/${sp2.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440512" }
    });
    await app.inject({
      method: "POST",
      url: `/api/v1/events/${rio.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440513" }
    });

    const boostRes = await app.inject({
      method: "POST",
      url: `/api/v1/events/${sp2.id}/boost`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        durationDays: 7,
        idempotencyKey: "550e8400-e29b-41d4-a716-446655440514"
      }
    });
    expect(boostRes.statusCode).toBe(200);
    expect(boostRes.json().isBoosted).toBe(true);

    const spQuery = await app.inject({
      method: "GET",
      url: "/api/v1/events?location=Sao+Paulo"
    });
    expect(spQuery.statusCode).toBe(200);
    const spItems = spQuery.json().items;
    expect(spItems).toHaveLength(2);
    expect(spItems[0].title).toBe("Sao Paulo Boosted Later");
    expect(spItems[1].title).toBe("Sao Paulo Earlier");

    const balanceRes = await app.inject({
      method: "GET",
      url: "/api/v1/wallet/balance",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(balanceRes.json().balance).toBe(
      600 - 3 * EVENT_PUBLISH_COST - EVENT_BOOST_COST
    );
  });

  it("allows creator and platform admin to update or archive an event, rejects other regular users, and hides archived events from discovery", async () => {
    db.seedWalletBalance("user_1", 100);

    const created = (
      await app.inject({
        method: "POST",
        url: "/api/v1/events",
        headers: { authorization: "Bearer token_user_1" },
        payload: sampleDraft()
      })
    ).json();

    await app.inject({
      method: "POST",
      url: `/api/v1/events/${created.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440599" }
    });

    const forbiddenUpdate = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${created.id}`,
      headers: { authorization: "Bearer token_user_2" },
      payload: { title: "Unauthorized Edit" }
    });
    expect(forbiddenUpdate.statusCode).toBe(403);

    const creatorUpdate = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${created.id}`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { title: "Sao Paulo Open Updated" }
    });
    expect(creatorUpdate.statusCode).toBe(200);
    expect(creatorUpdate.json().title).toBe("Sao Paulo Open Updated");

    const adminUpdate = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${created.id}`,
      headers: { authorization: "Bearer token_admin" },
      payload: { city: "Campinas" }
    });
    expect(adminUpdate.statusCode).toBe(200);
    expect(adminUpdate.json().city).toBe("Campinas");

    const forbiddenDelete = await app.inject({
      method: "DELETE",
      url: `/api/v1/events/${created.id}`,
      headers: { authorization: "Bearer token_user_2" }
    });
    expect(forbiddenDelete.statusCode).toBe(403);

    // Published events cannot be deleted directly (must archive)
    const deletePublished = await app.inject({
      method: "DELETE",
      url: `/api/v1/events/${created.id}`,
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(deletePublished.statusCode).toBe(409);
    expect(deletePublished.json().error.code).toBe("INVALID_EVENT_STATE");

    const archiveRes = await app.inject({
      method: "POST",
      url: `/api/v1/events/${created.id}/archive`,
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(archiveRes.statusCode).toBe(200);
    expect(archiveRes.json().status).toBe("ARCHIVED");

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/events"
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().items).toHaveLength(0);
  });

  it("lists both active and inactive events owned by the authenticated user via GET /events/mine", async () => {
    db.seedWalletBalance("user_1", 100);

    const draftRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: { ...sampleDraft(), title: "User 1 Draft Event" }
    });
    const pubDraftRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: { ...sampleDraft(), title: "User 1 Published Event" }
    });
    await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_2" },
      payload: { ...sampleDraft(), title: "User 2 Draft Event" }
    });

    await app.inject({
      method: "POST",
      url: `/api/v1/events/${pubDraftRes.json().id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440611" }
    });

    await app.inject({
      method: "DELETE",
      url: `/api/v1/events/${draftRes.json().id}`,
      headers: { authorization: "Bearer token_user_1" }
    });

    const mineRes = await app.inject({
      method: "GET",
      url: "/api/v1/events/mine",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(mineRes.statusCode).toBe(200);
    const mineBody = mineRes.json();
    expect(mineBody.items).toHaveLength(1);
    expect(mineBody.items[0].status).toBe("PUBLISHED");
  });

  it("enforces 2000-char descriptions, WhatsApp phone requirement, and validates dynamic tags", async () => {
    const tagsRes = await app.inject({
      method: "GET",
      url: "/api/v1/events/tags"
    });
    expect(tagsRes.statusCode).toBe(200);
    expect(tagsRes.json().items.length).toBeGreaterThanOrEqual(6);

    const tooLongDescRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft({ description: "a".repeat(2001) })
    });
    expect(tooLongDescRes.statusCode).toBe(400);

    const missingPhoneWhatsappRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft({ whatsappEnabled: true })
    });
    expect(missingPhoneWhatsappRes.statusCode).toBe(400);

    const unknownTagRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft({ tagSlugs: ["FREE", "NON_EXISTENT_TAG"] })
    });
    expect(unknownTagRes.statusCode).toBe(400);

    const validCreateRes = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: { authorization: "Bearer token_user_1" },
      payload: sampleDraft({
        imageUrl: "https://example.com/banner.webp",
        mapsUrl: "https://maps.google.com/?q=Sao+Paulo",
        externalUrl: "https://example.com/register",
        contactName: "Hugo Calderano",
        contactPhone: "+55 11 99999-1234",
        contactEmail: "hugo@club.example.com",
        whatsappEnabled: true,
        whatsappDefaultMessage: "Hi! Interested in the tournament.",
        tagSlugs: ["FREE", "OFFICIAL_TOURNAMENT"]
      })
    });
    expect(validCreateRes.statusCode).toBe(201);
    const created = validCreateRes.json();
    expect(created.externalUrl).toBe("https://example.com/register");
    expect(created.whatsappEnabled).toBe(true);
    expect(created.tags.map((tag: { slug: string }) => tag.slug)).toEqual([
      "FREE",
      "OFFICIAL_TOURNAMENT"
    ]);

    const clearPhoneWhileWhatsappOn = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${created.id}`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { contactPhone: null }
    });
    expect(clearPhoneWhileWhatsappOn.statusCode).toBe(400);

    const validUpdate = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${created.id}`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        tagSlugs: ["PRIZES_INCLUDED"]
      }
    });
    expect(validUpdate.statusCode).toBe(200);
    expect(validUpdate.json().tags.map((tag: { slug: string }) => tag.slug)).toEqual([
      "PRIZES_INCLUDED"
    ]);
  });

  it("buckets marketplace events into promoted, upcoming, ongoing, and finished with shared filters", async () => {
    db.seedWalletBalance("user_1", 1000);
    const now = Date.now();
    const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

    const createAndPublish = async (
      overrides: Record<string, unknown>,
      keySuffix: string,
      boost = false
    ) => {
      const draft = (
        await app.inject({
          method: "POST",
          url: "/api/v1/events",
          headers: { authorization: "Bearer token_user_1" },
          payload: sampleDraft(overrides)
        })
      ).json();
      await app.inject({
        method: "POST",
        url: `/api/v1/events/${draft.id}/publish`,
        headers: { authorization: "Bearer token_user_1" },
        payload: { idempotencyKey: `550e8400-e29b-41d4-a716-4466554407${keySuffix}` }
      });
      if (boost) {
        await app.inject({
          method: "POST",
          url: `/api/v1/events/${draft.id}/boost`,
          headers: { authorization: "Bearer token_user_1" },
          payload: {
            durationDays: 7,
            idempotencyKey: `550e8400-e29b-41d4-a716-4466554408${keySuffix}`
          }
        });
      }
      return draft;
    };

    await createAndPublish(
      {
        title: "Promoted Future Masters",
        city: "Sao Paulo",
        startDate: iso(3 * 86400_000),
        endDate: iso(4 * 86400_000),
        tagSlugs: ["OFFICIAL_TOURNAMENT", "PRIZES_INCLUDED"]
      },
      "01",
      true
    );
    await createAndPublish(
      {
        title: "Live Ongoing Open",
        city: "Rio de Janeiro",
        startDate: iso(-3600_000),
        endDate: iso(3600_000),
        tagSlugs: ["FREE", "COME_TO_WATCH"]
      },
      "02"
    );
    await createAndPublish(
      {
        title: "Finished Classics Cup",
        city: "Sao Paulo",
        startDate: iso(-5 * 86400_000),
        endDate: iso(-4 * 86400_000),
        tagSlugs: ["FREE"]
      },
      "03"
    );

    const allMarketplace = (
      await app.inject({
        method: "GET",
        url: "/api/v1/events/marketplace"
      })
    ).json();

    expect(allMarketplace.promoted.map((e: { title: string }) => e.title)).toEqual([
      "Promoted Future Masters"
    ]);
    expect(allMarketplace.upcoming.map((e: { title: string }) => e.title)).toEqual([
      "Promoted Future Masters"
    ]);
    expect(allMarketplace.ongoing.map((e: { title: string }) => e.title)).toEqual([
      "Live Ongoing Open"
    ]);
    expect(allMarketplace.finished.map((e: { title: string }) => e.title)).toEqual([
      "Finished Classics Cup"
    ]);

    const filteredByTag = (
      await app.inject({
        method: "GET",
        url: "/api/v1/events/marketplace?tags=FREE&location=Sao+Paulo"
      })
    ).json();
    expect(filteredByTag.promoted).toHaveLength(0);
    expect(filteredByTag.upcoming).toHaveLength(0);
    expect(filteredByTag.ongoing).toHaveLength(0);
    expect(filteredByTag.finished.map((e: { title: string }) => e.title)).toEqual([
      "Finished Classics Cup"
    ]);

    const filteredByName = (
      await app.inject({
        method: "GET",
        url: "/api/v1/events/marketplace?name=Ongoing"
      })
    ).json();
    expect(filteredByName.ongoing.map((e: { title: string }) => e.title)).toEqual([
      "Live Ongoing Open"
    ]);
    expect(filteredByName.promoted).toHaveLength(0);
    expect(filteredByName.finished).toHaveLength(0);
  });

  it("redacts boostedUntil for public/non-manager viewers while exposing it to creator and admin", async () => {
    db.seedWalletBalance("user_1", 500);
    const now = Date.now();
    const draft = (
      await app.inject({
        method: "POST",
        url: "/api/v1/events",
        headers: { authorization: "Bearer token_user_1" },
        payload: sampleDraft({
          startDate: new Date(now + 3 * 86400_000).toISOString(),
          endDate: new Date(now + 4 * 86400_000).toISOString()
        })
      })
    ).json();

    await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440901" }
    });
    const boostRes = await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/boost`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        durationDays: 7,
        idempotencyKey: "550e8400-e29b-41d4-a716-446655440902"
      }
    });
    expect(boostRes.statusCode).toBe(200);
    expect(boostRes.json().boostedUntil).not.toBeNull();

    // Anonymous detail view hides boostedUntil
    const anonDetail = (
      await app.inject({ method: "GET", url: `/api/v1/events/${draft.id}` })
    ).json();
    expect(anonDetail.isBoosted).toBe(true);
    expect(anonDetail.boostedUntil).toBeNull();

    // Other authenticated user hides boostedUntil
    const otherDetail = (
      await app.inject({
        method: "GET",
        url: `/api/v1/events/${draft.id}`,
        headers: { authorization: "Bearer token_user_2" }
      })
    ).json();
    expect(otherDetail.isBoosted).toBe(true);
    expect(otherDetail.boostedUntil).toBeNull();

    // Search & marketplace hide boostedUntil for public viewers
    const publicSearch = (
      await app.inject({ method: "GET", url: "/api/v1/events" })
    ).json();
    expect(publicSearch.items[0].isBoosted).toBe(true);
    expect(publicSearch.items[0].boostedUntil).toBeNull();

    const publicMarketplace = (
      await app.inject({ method: "GET", url: "/api/v1/events/marketplace" })
    ).json();
    expect(publicMarketplace.promoted[0].isBoosted).toBe(true);
    expect(publicMarketplace.promoted[0].boostedUntil).toBeNull();

    // Creator & platform admin see boostedUntil
    const ownerDetail = (
      await app.inject({
        method: "GET",
        url: `/api/v1/events/${draft.id}`,
        headers: { authorization: "Bearer token_user_1" }
      })
    ).json();
    expect(ownerDetail.boostedUntil).not.toBeNull();

    const adminDetail = (
      await app.inject({
        method: "GET",
        url: `/api/v1/events/${draft.id}`,
        headers: { authorization: "Bearer token_admin" }
      })
    ).json();
    expect(adminDetail.boostedUntil).not.toBeNull();
  });

  it("expires stale boosts, blocks double boosting, clears boost on archive, and allows republishing archived events", async () => {
    db.seedWalletBalance("user_1", 1000);
    const now = Date.now();
    const draft = (
      await app.inject({
        method: "POST",
        url: "/api/v1/events",
        headers: { authorization: "Bearer token_user_1" },
        payload: sampleDraft({
          startDate: new Date(now + 5 * 86400_000).toISOString(),
          endDate: new Date(now + 6 * 86400_000).toISOString()
        })
      })
    ).json();

    await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440911" }
    });
    await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/boost`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        durationDays: 7,
        idempotencyKey: "550e8400-e29b-41d4-a716-446655440912"
      }
    });

    // Double boost rejected while active
    const doubleBoost = await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/boost`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        durationDays: 7,
        idempotencyKey: "550e8400-e29b-41d4-a716-446655440913"
      }
    });
    expect(doubleBoost.statusCode).toBe(409);
    expect(doubleBoost.json().error.code).toBe("EVENT_ALREADY_BOOSTED");

    // Simulate boost expiry
    const stored = db.getEvents().find((e) => e.id === draft.id)!;
    stored.boostedUntil = new Date(now - 1000);

    const afterExpiry = (
      await app.inject({ method: "GET", url: "/api/v1/events" })
    ).json();
    expect(afterExpiry.items[0].isBoosted).toBe(false);
    expect(stored.isBoosted).toBe(false);

    // Owner can boost again once expired
    const reboost = await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/boost`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        durationDays: 7,
        idempotencyKey: "550e8400-e29b-41d4-a716-446655440914"
      }
    });
    expect(reboost.statusCode).toBe(200);
    expect(reboost.json().isBoosted).toBe(true);

    // Archiving clears active boost
    const archived = (
      await app.inject({
        method: "POST",
        url: `/api/v1/events/${draft.id}/archive`,
        headers: { authorization: "Bearer token_user_1" }
      })
    ).json();
    expect(archived.status).toBe("ARCHIVED");
    expect(archived.isBoosted).toBe(false);
    expect(archived.boostedUntil).toBeNull();

    // Archived event can be republished for EVENT_PUBLISH_COST
    const republish = await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440915" }
    });
    expect(republish.statusCode).toBe(200);
    expect(republish.json().status).toBe("PUBLISHED");
    expect(republish.json().isBoosted).toBe(false);
  });

  it("enforces Option A anti-abuse edit locks on published events (date shift ±7d, title lock after start, read-only after end)", async () => {
    db.seedWalletBalance("user_1", 500);
    const now = Date.now();
    const startMs = now + 10 * 86400_000;
    const endMs = now + 11 * 86400_000;

    const draft = (
      await app.inject({
        method: "POST",
        url: "/api/v1/events",
        headers: { authorization: "Bearer token_user_1" },
        payload: sampleDraft({
          startDate: new Date(startMs).toISOString(),
          endDate: new Date(endMs).toISOString()
        })
      })
    ).json();

    await app.inject({
      method: "POST",
      url: `/api/v1/events/${draft.id}/publish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { idempotencyKey: "550e8400-e29b-41d4-a716-446655440921" }
    });

    // Shift within ±7 days succeeds
    const validShift = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${draft.id}`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        startDate: new Date(startMs + 3 * 86400_000).toISOString(),
        endDate: new Date(endMs + 3 * 86400_000).toISOString()
      }
    });
    expect(validShift.statusCode).toBe(200);

    // Shift > ±7 days from publishedStartAt rejected
    const invalidShift = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${draft.id}`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        startDate: new Date(startMs + 10 * 86400_000).toISOString(),
        endDate: new Date(endMs + 10 * 86400_000).toISOString()
      }
    });
    expect(invalidShift.statusCode).toBe(409);
    expect(invalidShift.json().error.code).toBe("EVENT_EDIT_LOCKED");
    expect(invalidShift.json().error.details.reason).toBe("DATE_SHIFT_LIMIT_EXCEEDED");

    // Once event starts, title is locked (description still editable)
    const stored = db.getEvents().find((e) => e.id === draft.id)!;
    stored.startAt = new Date(now - 3600_000);
    stored.endAt = new Date(now + 3600_000);

    const titleEdit = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${draft.id}`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { title: "Swapped Event Name" }
    });
    expect(titleEdit.statusCode).toBe(409);
    expect(titleEdit.json().error.details.reason).toBe("TITLE_LOCKED_AFTER_START");

    const descEdit = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${draft.id}`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { description: "Updated live schedule." }
    });
    expect(descEdit.statusCode).toBe(200);

    // Once event ends, non-admin edits are blocked (admin can still override)
    stored.endAt = new Date(now - 1000);

    const endedEdit = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${draft.id}`,
      headers: { authorization: "Bearer token_user_1" },
      payload: { description: "Trying to recycle finished event." }
    });
    expect(endedEdit.statusCode).toBe(409);
    expect(endedEdit.json().error.details.reason).toBe("EVENT_ENDED");

    const adminOverride = await app.inject({
      method: "PATCH",
      url: `/api/v1/events/${draft.id}`,
      headers: { authorization: "Bearer token_admin" },
      payload: { description: "Admin correction." }
    });
    expect(adminOverride.statusCode).toBe(200);
  });
});
