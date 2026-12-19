import { Prisma, type PrismaClient } from "@prisma/client";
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
import { registerWalletRoutes } from "../wallet/wallet.routes.js";
import type { LedgerEntryType } from "../wallet/wallet.types.js";
import { registerProfilesRoutes } from "./profiles.routes.js";
import type {
  DominantHand,
  GripStyle,
  PlayStyle,
  ProfileStatus,
  ProfileVisibility,
  RatingSystem,
  ResultPlacement
} from "./profiles.types.js";

type StoredUser = {
  id: string;
  clerkUserId: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  avatarUrl?: string | null;
  role?: "USER" | "PLATFORM_ADMIN";
};

type StoredRating = {
  id: string;
  profileId: string;
  system: RatingSystem;
  customSystemName: string | null;
  points: number;
  createdAt: Date;
  updatedAt: Date;
};

type StoredResult = {
  id: string;
  profileId: string;
  placement: ResultPlacement;
  tournamentName: string;
  category: string | null;
  year: number;
  count: number;
  createdAt: Date;
  updatedAt: Date;
};

type StoredProfile = {
  id: string;
  userId: string;
  username: string;
  city: string | null;
  state: string | null;
  country: string;
  instagramUrl: string | null;
  description: string | null;
  preferredLocale: string;
  status: ProfileStatus;
  visibility?: ProfileVisibility;
  gripStyle?: GripStyle | null;
  dominantHand?: DominantHand | null;
  playStyle?: PlayStyle | null;
  category?: string | null;
  hasNoRating?: boolean;
  completionRewardGrantedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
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

type StoredClubMembership = {
  id: string;
  clubStatus: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  memberUserIds: string[];
};

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const pickFields = <T extends Record<string, unknown>>(
  record: T,
  select?: Record<string, unknown>
): Record<string, unknown> => {
  if (!select) {
    return { ...record };
  }

  const picked: Record<string, unknown> = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled) {
      picked[key] = record[key];
    }
  }
  return picked;
};

const createInMemoryPrisma = () => {
  const users = new Map<string, StoredUser>();
  const profilesByUserId = new Map<string, StoredProfile>();
  const ratings: StoredRating[] = [];
  const results: StoredResult[] = [];
  const clubs: StoredClubMembership[] = [];
  const walletsByUserId = new Map<string, StoredWallet>();
  const ledgerEntries: StoredLedgerEntry[] = [];
  const userFollows: Array<{ followerId: string; followingId: string; createdAt: Date }> = [];
  let forceNextCreateConflict = false;
  let forceNextUpdateConflict = false;

  const findUserByClerkUserId = (clerkUserId: string): StoredUser | undefined => {
    for (const user of users.values()) {
      if (user.clerkUserId === clerkUserId) {
        return user;
      }
    }
    return undefined;
  };

  const findProfileByUsername = (
    username: string,
    caseInsensitive = false
  ): StoredProfile | undefined => {
    const target = caseInsensitive ? username.toLowerCase() : username;
    for (const profile of profilesByUserId.values()) {
      const candidate = caseInsensitive
        ? profile.username.toLowerCase()
        : profile.username;
      if (candidate === target) {
        return profile;
      }
    }
    return undefined;
  };

  const hydrateProfile = (
    profile: StoredProfile,
    select?: Record<string, unknown>
  ): Record<string, unknown> => {
    const owner = users.get(profile.userId);
    const profileRatings = ratings
      .filter((r) => r.profileId === profile.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const profileResults = results
      .filter((r) => r.profileId === profile.id)
      .sort((a, b) => b.year - a.year || b.createdAt.getTime() - a.createdAt.getTime());

    const enriched: Record<string, unknown> = {
      ...profile,
      visibility: profile.visibility ?? "PUBLIC",
      gripStyle: profile.gripStyle ?? null,
      dominantHand: profile.dominantHand ?? null,
      playStyle: profile.playStyle ?? null,
      category: profile.category ?? null,
      hasNoRating: profile.hasNoRating ?? false,
      completionRewardGrantedAt: profile.completionRewardGrantedAt ?? null,
      user: owner
        ? {
            firstName: owner.firstName ?? null,
            lastName: owner.lastName ?? null,
            fullName: owner.fullName ?? null,
            avatarUrl: owner.avatarUrl ?? null,
            _count: {
              followers: userFollows.filter((f) => f.followingId === owner.id).length,
              following: userFollows.filter((f) => f.followerId === owner.id).length
            }
          }
        : null,
      ratings: profileRatings.map((r) => ({
        id: r.id,
        system: r.system,
        customSystemName: r.customSystemName,
        points: r.points
      })),
      bestResults: profileResults.map((r) => ({
        id: r.id,
        placement: r.placement,
        tournamentName: r.tournamentName,
        category: r.category,
        year: r.year,
        count: r.count
      }))
    };

    return pickFields(enriched, select);
  };

  const filterDirectoryProfiles = (where?: Record<string, unknown>) => {
    const orClauses = (where?.OR as Array<Record<string, unknown>> | undefined) ?? [];
    const term =
      typeof (orClauses[0]?.username as { contains?: string } | undefined)?.contains ===
      "string"
        ? ((orClauses[0]?.username as { contains: string }).contains).toLowerCase()
        : null;

    return Array.from(profilesByUserId.values()).filter((p) => {
      if (where?.status && p.status !== where.status) return false;
      if (where?.visibility && (p.visibility ?? "PUBLIC") !== where.visibility) {
        return false;
      }
      if (!term) return true;
      const owner = users.get(p.userId);
      return (
        p.username.toLowerCase().includes(term) ||
        Boolean(owner?.fullName?.toLowerCase().includes(term)) ||
        Boolean(owner?.firstName?.toLowerCase().includes(term)) ||
        Boolean(owner?.lastName?.toLowerCase().includes(term))
      );
    });
  };

  const prismaMock: Record<string, unknown> = {
    $transaction: async <T>(fn: (tx: Record<string, unknown>) => Promise<T>) =>
      fn(prismaMock),
    $queryRaw: async () => [],
    user: {
      findUnique: async ({
        where
      }: {
        where: { id?: string; clerkUserId?: string };
      }) => {
        const user = where.id
          ? users.get(where.id)
          : where.clerkUserId
            ? findUserByClerkUserId(where.clerkUserId)
            : undefined;
        if (!user) {
          return null;
        }
        const profile = profilesByUserId.get(user.id);
        return {
          id: user.id,
          clerkUserId: user.clerkUserId,
          email: user.email,
          role: user.role ?? "USER",
          profile: profile ? { id: profile.id } : null
        };
      },
      upsert: async ({
        where,
        create
      }: {
        where: { clerkUserId: string };
        update: { email: string };
        create: { clerkUserId: string; email: string };
      }) => {
        const existing = findUserByClerkUserId(where.clerkUserId);
        if (existing) {
          existing.email = create.email;
          return existing;
        }
        const created: StoredUser = {
          id: `user_${users.size + 1}`,
          clerkUserId: where.clerkUserId,
          email: create.email
        };
        users.set(created.id, created);
        return created;
      }
    },
    userFollow: {
      findUnique: async ({
        where
      }: {
        where: {
          followerId_followingId: { followerId: string; followingId: string };
        };
      }) => {
        const match = userFollows.find(
          (f) =>
            f.followerId === where.followerId_followingId.followerId &&
            f.followingId === where.followerId_followingId.followingId
        );
        return match ? { id: `${match.followerId}_${match.followingId}` } : null;
      },
      count: async ({
        where
      }: {
        where: { followingId?: string; followerId?: string };
      }) =>
        userFollows.filter(
          (f) =>
            (!where.followingId || f.followingId === where.followingId) &&
            (!where.followerId || f.followerId === where.followerId)
        ).length,
      upsert: async ({
        create
      }: {
        where: {
          followerId_followingId: { followerId: string; followingId: string };
        };
        update: Record<string, never>;
        create: { followerId: string; followingId: string };
      }) => {
        const existing = userFollows.find(
          (f) =>
            f.followerId === create.followerId &&
            f.followingId === create.followingId
        );
        if (existing) return existing;
        const created = {
          followerId: create.followerId,
          followingId: create.followingId,
          createdAt: new Date()
        };
        userFollows.push(created);
        return created;
      },
      deleteMany: async ({
        where
      }: {
        where: { followerId: string; followingId: string };
      }) => {
        let count = 0;
        for (let i = userFollows.length - 1; i >= 0; i--) {
          if (
            userFollows[i]?.followerId === where.followerId &&
            userFollows[i]?.followingId === where.followingId
          ) {
            userFollows.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
      findMany: async ({
        where
      }: {
        where: {
          followingId?: string | { in: string[] };
          followerId?: string;
        };
      }) => {
        if (typeof where.followingId === "string") {
          return userFollows
            .filter((f) => f.followingId === where.followingId)
            .map((f) => {
              const followerUser = users.get(f.followerId)!;
              const followerProfile = profilesByUserId.get(f.followerId);
              return {
                createdAt: f.createdAt,
                follower: {
                  id: followerUser.id,
                  firstName: followerUser.firstName ?? null,
                  lastName: followerUser.lastName ?? null,
                  fullName: followerUser.fullName ?? null,
                  avatarUrl: followerUser.avatarUrl ?? null,
                  profile: followerProfile
                    ? { username: followerProfile.username }
                    : null
                }
              };
            });
        }
        if (typeof where.followerId === "string") {
          const followingIdsFilter =
            where.followingId && typeof where.followingId === "object"
              ? where.followingId.in
              : null;

          return userFollows
            .filter(
              (f) =>
                f.followerId === where.followerId &&
                (!followingIdsFilter || followingIdsFilter.includes(f.followingId))
            )
            .map((f) => {
              const followingUser = users.get(f.followingId)!;
              const followingProfile = profilesByUserId.get(f.followingId);
              return {
                followingId: f.followingId,
                createdAt: f.createdAt,
                following: {
                  id: followingUser.id,
                  firstName: followingUser.firstName ?? null,
                  lastName: followingUser.lastName ?? null,
                  fullName: followingUser.fullName ?? null,
                  avatarUrl: followingUser.avatarUrl ?? null,
                  profile: followingProfile
                    ? { username: followingProfile.username }
                    : null
                }
              };
            });
        }
        return [];
      }
    },
    club: {
      findFirst: async ({
        where
      }: {
        where: {
          status?: string;
          AND?: Array<{ members: { some: { userId: string; status: string } } }>;
        };
      }) => {
        const reqIds = (where.AND ?? []).map((clause) => clause.members.some.userId);
        const found = clubs.find(
          (club) =>
            (!where.status || club.clubStatus === where.status) &&
            reqIds.every((id) => club.memberUserIds.includes(id))
        );
        return found ? { id: found.id } : null;
      }
    },
    wallet: {
      findUnique: async ({ where }: { where: { userId: string } }) =>
        walletsByUserId.get(where.userId) ?? null,
      upsert: async ({ where }: { where: { userId: string } }) => {
        const existing = walletsByUserId.get(where.userId);
        if (existing) return { ...existing };
        const created: StoredWallet = {
          id: `wallet_${walletsByUserId.size + 1}`,
          userId: where.userId,
          currentBalance: 0,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        walletsByUserId.set(where.userId, created);
        return { ...created };
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: { currentBalance: number };
      }) => {
        for (const wallet of walletsByUserId.values()) {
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
      }) =>
        ledgerEntries.find(
          (e) =>
            e.walletId === where.walletId &&
            (!where.type || e.type === where.type) &&
            (!where.referenceType || e.referenceType === where.referenceType) &&
            (!where.referenceId || e.referenceId === where.referenceId)
        ) ?? null,
      groupBy: async ({ where }: { where: { walletId: string } }) => {
        const totals = new Map<LedgerEntryType, number>();
        for (const e of ledgerEntries) {
          if (e.walletId === where.walletId) {
            totals.set(e.type, (totals.get(e.type) ?? 0) + e.amount);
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
        const entry: StoredLedgerEntry = {
          id: `le_${ledgerEntries.length + 1}`,
          ...data,
          createdAt: new Date()
        };
        ledgerEntries.push(entry);
        return entry;
      }
    },
    profileRating: {
      deleteMany: async ({ where }: { where: { profileId: string } }) => {
        for (let i = ratings.length - 1; i >= 0; i--) {
          if (ratings[i]?.profileId === where.profileId) {
            ratings.splice(i, 1);
          }
        }
      },
      createMany: async ({
        data
      }: {
        data: Array<{
          profileId: string;
          system: RatingSystem;
          customSystemName?: string | null;
          points: number;
        }>;
      }) => {
        const now = new Date();
        for (const item of data) {
          ratings.push({
            id: `rat_${ratings.length + 1}`,
            profileId: item.profileId,
            system: item.system,
            customSystemName: item.customSystemName ?? null,
            points: item.points,
            createdAt: now,
            updatedAt: now
          });
        }
      }
    },
    profileResult: {
      deleteMany: async ({ where }: { where: { profileId: string } }) => {
        for (let i = results.length - 1; i >= 0; i--) {
          if (results[i]?.profileId === where.profileId) {
            results.splice(i, 1);
          }
        }
      },
      createMany: async ({
        data
      }: {
        data: Array<{
          profileId: string;
          placement: ResultPlacement;
          tournamentName: string;
          category?: string | null;
          year: number;
          count: number;
        }>;
      }) => {
        const now = new Date();
        for (const item of data) {
          results.push({
            id: `res_${results.length + 1}`,
            profileId: item.profileId,
            placement: item.placement,
            tournamentName: item.tournamentName,
            category: item.category ?? null,
            year: item.year,
            count: item.count,
            createdAt: now,
            updatedAt: now
          });
        }
      }
    },
    profile: {
      findUnique: async ({
        where,
        select
      }: {
        where: { userId?: string; username?: string };
        select?: Record<string, unknown>;
      }) => {
        const profile = where.userId
          ? profilesByUserId.get(where.userId)
          : where.username
            ? findProfileByUsername(where.username)
            : undefined;

        if (!profile) {
          return null;
        }
        return hydrateProfile(profile, select);
      },
      findUniqueOrThrow: async ({
        where,
        select
      }: {
        where: { userId: string };
        select?: Record<string, unknown>;
      }) => {
        const profile = profilesByUserId.get(where.userId);
        if (!profile) throw new Error("Profile not found");
        return hydrateProfile(profile, select);
      },
      findFirst: async ({
        where,
        select
      }: {
        where: {
          username?: string | { equals: string; mode?: string };
          status?: ProfileStatus;
        };
        select?: Record<string, unknown>;
      }) => {
        const usernameStr =
          typeof where.username === "string"
            ? where.username
            : where.username?.equals;
        const profile = usernameStr
          ? findProfileByUsername(
              usernameStr,
              typeof where.username === "object" &&
                where.username.mode === "insensitive"
            )
          : undefined;

        if (!profile) {
          return null;
        }
        if (where.status && profile.status !== where.status) {
          return null;
        }
        return hydrateProfile(profile, select);
      },
      count: async ({ where }: { where?: Record<string, unknown> }) =>
        filterDirectoryProfiles(where).length,
      findMany: async ({
        where,
        skip = 0,
        take = 20,
        select
      }: {
        where?: Record<string, unknown>;
        skip?: number;
        take?: number;
        select?: Record<string, unknown>;
      }) =>
        filterDirectoryProfiles(where)
          .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
          .slice(skip, skip + take)
          .map((p) => hydrateProfile(p, select)),
      create: async ({
        data,
        select
      }: {
        data: Omit<StoredProfile, "id" | "createdAt" | "updatedAt"> & {
          ratings?: { create?: Array<Omit<StoredRating, "id" | "profileId" | "createdAt" | "updatedAt">> };
          bestResults?: { create?: Array<Omit<StoredResult, "id" | "profileId" | "createdAt" | "updatedAt">> };
        };
        select?: Record<string, unknown>;
      }) => {
        if (forceNextCreateConflict) {
          forceNextCreateConflict = false;
          throw new Prisma.PrismaClientKnownRequestError(
            "Unique constraint failed",
            {
              code: "P2002",
              clientVersion: "7.7.0",
              meta: { target: ["username"] }
            }
          );
        }

        const now = new Date();
        const { ratings: nestedRatings, bestResults: nestedResults, ...profileFields } = data;
        const stored: StoredProfile = {
          id: `prof_${profilesByUserId.size + 1}`,
          ...profileFields,
          createdAt: now,
          updatedAt: now
        };
        profilesByUserId.set(data.userId, stored);

        for (const item of nestedRatings?.create ?? []) {
          ratings.push({
            id: `rat_${ratings.length + 1}`,
            profileId: stored.id,
            system: item.system,
            customSystemName: item.customSystemName ?? null,
            points: item.points,
            createdAt: now,
            updatedAt: now
          });
        }
        for (const item of nestedResults?.create ?? []) {
          results.push({
            id: `res_${results.length + 1}`,
            profileId: stored.id,
            placement: item.placement,
            tournamentName: item.tournamentName,
            category: item.category ?? null,
            year: item.year,
            count: item.count ?? 1,
            createdAt: now,
            updatedAt: now
          });
        }

        return hydrateProfile(stored, select);
      },
      update: async ({
        where,
        data,
        select
      }: {
        where: { userId: string };
        data: Partial<StoredProfile>;
        select?: Record<string, unknown>;
      }) => {
        if (forceNextUpdateConflict) {
          forceNextUpdateConflict = false;
          throw new Prisma.PrismaClientKnownRequestError(
            "Unique constraint failed",
            {
              code: "P2002",
              clientVersion: "7.7.0",
              meta: { target: ["username"] }
            }
          );
        }

        const existing = profilesByUserId.get(where.userId);
        if (!existing) {
          throw new Error("Profile not found");
        }

        const updated: StoredProfile = {
          ...existing,
          ...data,
          updatedAt: new Date()
        };
        profilesByUserId.set(where.userId, updated);
        return hydrateProfile(updated, select);
      }
    },
    notification: {
      upsert: async ({ create }: { create: Record<string, unknown> }) => ({
        id: "notif_mock_1",
        userId: String(create.userId ?? ""),
        actorUserId: (create.actorUserId as string | null) ?? null,
        actor: null,
        type: String(create.type ?? "NEW_FOLLOWER"),
        actionStatus: String(create.actionStatus ?? "NONE"),
        entityType: (create.entityType as string | null) ?? null,
        entityId: (create.entityId as string | null) ?? null,
        payload: (create.payload as Record<string, unknown>) ?? {},
        readAt: null,
        actedAt: null,
        createdAt: new Date(),
        updatedAt: new Date()
      }),
      create: async ({ data }: { data: Record<string, unknown> }) => ({
        id: "notif_mock_1",
        userId: String(data.userId ?? ""),
        actorUserId: (data.actorUserId as string | null) ?? null,
        actor: null,
        type: String(data.type ?? "NEW_FOLLOWER"),
        actionStatus: String(data.actionStatus ?? "NONE"),
        entityType: (data.entityType as string | null) ?? null,
        entityId: (data.entityId as string | null) ?? null,
        payload: (data.payload as Record<string, unknown>) ?? {},
        readAt: null,
        actedAt: null,
        createdAt: new Date(),
        updatedAt: new Date()
      }),
      updateMany: async () => ({ count: 0 })
    }
  };

  return {
    prisma: prismaMock as unknown as PrismaClient,
    seedUser: (user: StoredUser) => users.set(user.id, user),
    seedProfile: (profile: StoredProfile) =>
      profilesByUserId.set(profile.userId, profile),
    seedClubMembership: (club: StoredClubMembership) => clubs.push(club),
    triggerCreateConflictOnce: () => {
      forceNextCreateConflict = true;
    },
    triggerUpdateConflictOnce: () => {
      forceNextUpdateConflict = true;
    }
  };
};

describe("Profiles routes integration", () => {
  let app: ReturnType<typeof Fastify>;
  let db: ReturnType<typeof createInMemoryPrisma>;

  beforeEach(async () => {
    db = createInMemoryPrisma();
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
    await app.register(registerProfilesRoutes, { prefix: "/api/v1" });
    await app.register(registerWalletRoutes, { prefix: "/api/v1/wallet" });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  describe("POST /api/v1/profiles", () => {
    it("creates a profile with verified Bearer JWT and uses x-locale fallback", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: {
          authorization: "Bearer token_user_1",
          "x-locale": "pt-BR"
        },
        payload: {
          username: "hugo_tt",
          city: "Rio de Janeiro",
          state: "RJ",
          country: "Brazil",
          instagramUrl: "https://www.instagram.com/hugo_tt",
          description: "Topspin specialist"
        }
      });

      expect(response.statusCode).toBe(201);
      const body = response.json();
      expect(body).toMatchObject({
        userId: "user_1",
        username: "hugo_tt",
        city: "Rio de Janeiro",
        state: "RJ",
        country: "Brazil",
        instagramUrl: "https://www.instagram.com/hugo_tt",
        description: "Topspin specialist",
        preferredLocale: "pt-BR",
        status: "ACTIVE"
      });
    });

    it("rejects unauthenticated requests with 401", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        payload: {
          username: "hugo_tt",
          country: "Brazil"
        }
      });

      expect(response.statusCode).toBe(401);
      expect(response.json().error.code).toBe("AUTHENTICATION_REQUIRED");
    });

    it("rejects invalid Bearer tokens with 401 INVALID_AUTH_TOKEN", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: {
          authorization: "Bearer invalid_token"
        },
        payload: {
          username: "hugo_tt",
          country: "Brazil"
        }
      });

      expect(response.statusCode).toBe(401);
      expect(response.json().error.code).toBe("INVALID_AUTH_TOKEN");
    });

    it("rejects unknown private location fields (.strict())", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          username: "hugo_tt",
          country: "Brazil",
          address: "123 Secret Street",
          latitude: -22.9068
        }
      });

      expect(response.statusCode).toBe(400);
      expect(response.json().error.code).toBe("VALIDATION_ERROR");
    });

    it("accepts an @handle for instagramUrl and normalizes it to a canonical Instagram URL", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: {
          authorization: "Bearer token_user_1",
          "x-locale": "en"
        },
        payload: {
          username: "hugo_tt",
          country: "Brazil",
          instagramUrl: "@hugo.tt_official"
        }
      });

      expect(response.statusCode).toBe(201);
      expect(response.json()).toMatchObject({
        username: "hugo_tt",
        instagramUrl: "https://www.instagram.com/hugo.tt_official"
      });
    });

    it("rejects unsafe or non-Instagram URLs, malformed handles, and blank country", async () => {
      const xssUrlResponse = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          username: "hugo_tt",
          country: "Brazil",
          instagramUrl: "javascript:alert(1)"
        }
      });
      expect(xssUrlResponse.statusCode).toBe(400);

      const nonIgUrlResponse = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          username: "hugo_tt",
          country: "Brazil",
          instagramUrl: "https://evil.example/hugo_tt"
        }
      });
      expect(nonIgUrlResponse.statusCode).toBe(400);

      const badHandleResponse = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          username: "hugo_tt",
          country: "Brazil",
          instagramUrl: "@bad..handle"
        }
      });
      expect(badHandleResponse.statusCode).toBe(400);

      const blankCountryResponse = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          username: "hugo_tt",
          country: "   "
        }
      });
      expect(blankCountryResponse.statusCode).toBe(400);
    });

    it("returns 409 when username is already taken or user already has a profile", async () => {
      await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: { username: "hugo_tt", country: "Brazil" }
      });

      const duplicateOwner = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: { username: "hugo_tt_2", country: "Brazil" }
      });
      expect(duplicateOwner.statusCode).toBe(409);
      expect(duplicateOwner.json().error.code).toBe("PROFILE_ALREADY_EXISTS");

      const duplicateHandle = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_2" },
        payload: { username: "hugo_tt", country: "Brazil" }
      });
      expect(duplicateHandle.statusCode).toBe(409);
      expect(duplicateHandle.json().error.code).toBe(
        "PROFILE_USERNAME_ALREADY_EXISTS"
      );
    });

    it("maps Prisma P2002 race condition inside repository to 409 RESOURCE_CONFLICT", async () => {
      db.triggerCreateConflictOnce();

      const response = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: { username: "race_handle", country: "Brazil" }
      });

      expect(response.statusCode).toBe(409);
      expect(response.json().error.code).toBe("RESOURCE_CONFLICT");
    });
  });

  describe("GET /api/v1/profiles/me", () => {
    it("returns authenticated user's own profile", async () => {
      db.seedProfile({
        id: "prof_1",
        userId: "user_1",
        username: "hugo_tt",
        city: "Rio de Janeiro",
        state: "RJ",
        country: "Brazil",
        instagramUrl: null,
        description: null,
        preferredLocale: "en",
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date()
      });

      const response = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" }
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        userId: "user_1",
        username: "hugo_tt",
        preferredLocale: "en",
        status: "ACTIVE"
      });
    });

    it("returns 401 when unauthenticated and 404 when profile is missing", async () => {
      const unauth = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/me"
      });
      expect(unauth.statusCode).toBe(401);

      const missing = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(missing.statusCode).toBe(404);
      expect(missing.json().error.code).toBe("PROFILE_NOT_FOUND");
    });
  });

  describe("PUT & PATCH /api/v1/profiles/me", () => {
    beforeEach(() => {
      db.seedProfile({
        id: "prof_1",
        userId: "user_1",
        username: "hugo_pending",
        city: "Rio",
        state: "RJ",
        country: "Brazil",
        instagramUrl: "https://instagram.com/hugo_pending",
        description: "Initial",
        preferredLocale: "en",
        status: "PENDING",
        createdAt: new Date(),
        updatedAt: new Date()
      });
      db.seedProfile({
        id: "prof_2",
        userId: "user_2",
        username: "bruna_tt",
        city: "Sao Paulo",
        state: "SP",
        country: "Brazil",
        instagramUrl: null,
        description: null,
        preferredLocale: "pt-BR",
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date()
      });
    });

    it("PUT /api/v1/profiles/me updates fields, clears nullable values, and transitions PENDING to ACTIVE", async () => {
      const response = await app.inject({
        method: "PUT",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          username: "hugo_active",
          city: null,
          state: "SP",
          country: "Brazil",
          instagramUrl: null,
          description: "Ready for tournaments",
          preferredLocale: "pt-BR"
        }
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        userId: "user_1",
        username: "hugo_active",
        city: null,
        state: "SP",
        country: "Brazil",
        instagramUrl: null,
        description: "Ready for tournaments",
        preferredLocale: "pt-BR",
        status: "ACTIVE"
      });
    });

    it("PATCH /api/v1/profiles/me rejects username conflict with 409", async () => {
      const response = await app.inject({
        method: "PATCH",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" },
        payload: { username: "bruna_tt" }
      });

      expect(response.statusCode).toBe(409);
      expect(response.json().error.code).toBe("PROFILE_USERNAME_ALREADY_EXISTS");
    });

    it("rejects empty body and unknown fields with 400", async () => {
      const emptyRes = await app.inject({
        method: "PUT",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" },
        payload: {}
      });
      expect(emptyRes.statusCode).toBe(400);

      const unknownFieldRes = await app.inject({
        method: "PUT",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" },
        payload: { streetAddress: "999 Private Ave" }
      });
      expect(unknownFieldRes.statusCode).toBe(400);
    });

    it("maps Prisma P2002 race condition during update to 409 RESOURCE_CONFLICT", async () => {
      db.triggerUpdateConflictOnce();

      const response = await app.inject({
        method: "PUT",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" },
        payload: { username: "new_race_handle" }
      });

      expect(response.statusCode).toBe(409);
      expect(response.json().error.code).toBe("RESOURCE_CONFLICT");
    });
  });

  describe("GET /api/v1/profiles/:username", () => {
    beforeEach(() => {
      db.seedProfile({
        id: "prof_active",
        userId: "user_1",
        username: "hugo_tt",
        city: "Rio de Janeiro",
        state: "RJ",
        country: "Brazil",
        instagramUrl: "https://instagram.com/hugo_tt",
        description: "Public bio",
        preferredLocale: "pt-BR",
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date()
      });
      db.seedProfile({
        id: "prof_pending",
        userId: "user_2",
        username: "private_player",
        city: "Curitiba",
        state: "PR",
        country: "Brazil",
        instagramUrl: null,
        description: "Not yet active",
        preferredLocale: "en",
        status: "PENDING",
        createdAt: new Date(),
        updatedAt: new Date()
      });
    });

    it("returns public projection for ACTIVE profile without leaking internal or private fields", async () => {
      const response = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/hugo_tt"
      });

      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body).toMatchObject({
        username: "hugo_tt",
        city: "Rio de Janeiro",
        state: "RJ",
        country: "Brazil",
        instagramUrl: "https://instagram.com/hugo_tt",
        description: "Public bio"
      });
      expect(body).not.toHaveProperty("userId");
      expect(body).not.toHaveProperty("preferredLocale");
      expect(body).not.toHaveProperty("status");
      expect(body).not.toHaveProperty("email");
      expect(body).not.toHaveProperty("address");
    });

    it("hides PENDING profiles with 404 PROFILE_NOT_FOUND", async () => {
      const response = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/private_player"
      });

      expect(response.statusCode).toBe(404);
      expect(response.json().error.code).toBe("PROFILE_NOT_FOUND");
    });

    it("returns 404 for unknown username and 400 for invalid username format", async () => {
      const notFound = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/nobody_here"
      });
      expect(notFound.statusCode).toBe(404);

      const invalidSlug = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/ab"
      });
      expect(invalidSlug.statusCode).toBe(400);
      expect(invalidSlug.json().error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("PATCH /api/v1/profiles/:username", () => {
    beforeEach(() => {
      db.seedProfile({
        id: "prof_1",
        userId: "user_1",
        username: "hugo_tt",
        city: "Rio de Janeiro",
        state: "RJ",
        country: "Brazil",
        instagramUrl: null,
        description: "Original bio",
        preferredLocale: "pt-BR",
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date()
      });
    });

    it("allows profile owner and platform admin to update, but rejects other regular users", async () => {
      const ownerRes = await app.inject({
        method: "PATCH",
        url: "/api/v1/profiles/hugo_tt",
        headers: { authorization: "Bearer token_user_1" },
        payload: { city: "Niteroi" }
      });
      expect(ownerRes.statusCode).toBe(200);
      expect(ownerRes.json().city).toBe("Niteroi");

      const forbiddenRes = await app.inject({
        method: "PATCH",
        url: "/api/v1/profiles/hugo_tt",
        headers: { authorization: "Bearer token_user_2" },
        payload: { city: "Hacked City" }
      });
      expect(forbiddenRes.statusCode).toBe(403);
      expect(forbiddenRes.json().error.code).toBe("UNAUTHORIZED_PROFILE_ACTION");

      const adminRes = await app.inject({
        method: "PATCH",
        url: "/api/v1/profiles/hugo_tt",
        headers: { authorization: "Bearer token_admin" },
        payload: { description: "Admin updated bio" }
      });
      expect(adminRes.statusCode).toBe(200);
      expect(adminRes.json().description).toBe("Admin updated bio");
    });
  });

  describe("Expanded Player Card, Reward, Directory Search, Availability & Visibility", () => {
    it("persists structured fields, ratings, bestResults and grants 500 coins once upon completion", async () => {
      const createRes = await app.inject({
        method: "POST",
        url: "/api/v1/profiles",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          username: "hugo_tt",
          country: "Brazil",
          visibility: "PUBLIC",
          gripStyle: "SHAKEHAND",
          dominantHand: "RIGHT",
          playStyle: "OFFENSIVE",
          category: "Absoluto",
          hasNoRating: false,
          ratings: [
            { system: "CBTM", points: 2450 },
            { system: "ITTF", points: 2200 }
          ],
          bestResults: [
            {
              placement: "CHAMPION",
              tournamentName: "Liga Nipo Brasileira de Tenis de Mesa",
              category: "SUB 21 B",
              year: 2024,
              count: 2
            }
          ]
        }
      });

      expect(createRes.statusCode).toBe(201);
      const createdBody = createRes.json();
      expect(createdBody.isPlayerCardComplete).toBe(true);
      expect(createdBody.coinsAwardedNow).toBe(500);
      expect(createdBody.ratings).toHaveLength(2);
      expect(createdBody.bestResults).toHaveLength(1);
      expect(createdBody.bestResults[0]).toMatchObject({
        placement: "CHAMPION",
        count: 2,
        year: 2024
      });

      const balanceRes = await app.inject({
        method: "GET",
        url: "/api/v1/wallet/balance",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(balanceRes.statusCode).toBe(200);
      expect(balanceRes.json().balance).toBe(500);

      // Re-saving does not grant duplicate coins
      const updateRes = await app.inject({
        method: "PATCH",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" },
        payload: { hasNoRating: true }
      });
      expect(updateRes.statusCode).toBe(200);
      expect(updateRes.json().coinsAwardedNow).toBe(0);
      expect(updateRes.json().hasNoRating).toBe(true);
      expect(updateRes.json().ratings).toHaveLength(0);
    });

    it("rejects hasNoRating=true with non-empty ratings", async () => {
      db.seedProfile({
        id: "prof_1",
        userId: "user_1",
        username: "hugo_tt",
        city: null,
        state: null,
        country: "Brazil",
        instagramUrl: null,
        description: null,
        preferredLocale: "en",
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date()
      });

      const res = await app.inject({
        method: "PATCH",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          hasNoRating: true,
          ratings: [{ system: "CBTM", points: 1000 }]
        }
      });
      expect(res.statusCode).toBe(400);
    });

    it("searches PUBLIC profiles by fullName or username and enforces CLUB_MATES visibility", async () => {
      db.seedUser({
        id: "user_1",
        clerkUserId: "clerk_1",
        email: "hugo@example.com",
        fullName: "Hugo Calderano"
      });
      db.seedUser({
        id: "user_2",
        clerkUserId: "clerk_2",
        email: "bruna@example.com",
        fullName: "Bruna Takahashi"
      });
      db.seedProfile({
        id: "prof_1",
        userId: "user_1",
        username: "hugo_tt",
        city: "Rio",
        state: "RJ",
        country: "Brazil",
        instagramUrl: null,
        description: null,
        preferredLocale: "en",
        status: "ACTIVE",
        visibility: "PUBLIC",
        createdAt: new Date(),
        updatedAt: new Date()
      });
      db.seedProfile({
        id: "prof_2",
        userId: "user_2",
        username: "bruna_tt",
        city: "Sao Paulo",
        state: "SP",
        country: "Brazil",
        instagramUrl: null,
        description: null,
        preferredLocale: "en",
        status: "ACTIVE",
        visibility: "CLUB_MATES",
        createdAt: new Date(),
        updatedAt: new Date()
      });

      const dirRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles?q=Calderano"
      });
      expect(dirRes.statusCode).toBe(200);
      expect(dirRes.json().items).toHaveLength(1);
      expect(dirRes.json().items[0].username).toBe("hugo_tt");

      const hiddenDirRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles?q=Bruna"
      });
      expect(hiddenDirRes.statusCode).toBe(200);
      expect(hiddenDirRes.json().items).toHaveLength(0);

      // Club-mates only profile returns 403 before joining shared club
      const deniedRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/bruna_tt",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(deniedRes.statusCode).toBe(403);
      expect(deniedRes.json().error.code).toBe("PROFILE_CLUB_MATES_ONLY");

      // After sharing an active club, club mate can view it
      db.seedClubMembership({
        id: "club_shared",
        clubStatus: "ACTIVE",
        memberUserIds: ["user_1", "user_2"]
      });
      const allowedRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/bruna_tt",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(allowedRes.statusCode).toBe(200);
      expect(allowedRes.json().username).toBe("bruna_tt");

      // Username availability reports taken for other users and isCurrent for owner
      const takenRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/username-availability?username=bruna_tt",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(takenRes.statusCode).toBe(200);
      expect(takenRes.json()).toEqual({
        username: "bruna_tt",
        available: false,
        isCurrent: false
      });

      const ownRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/username-availability?username=hugo_tt",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(ownRes.statusCode).toBe(200);
      expect(ownRes.json()).toEqual({
        username: "hugo_tt",
        available: true,
        isCurrent: true
      });
    });

    it("supports follow, unfollow, remove follower, and listing followers/following", async () => {
      db.seedUser({
        id: "user_1",
        clerkUserId: "clerk_1",
        email: "hugo@example.com",
        fullName: "Hugo Calderano",
        avatarUrl: "https://img.example.com/hugo.png"
      });
      db.seedUser({
        id: "user_2",
        clerkUserId: "clerk_2",
        email: "bruna@example.com",
        fullName: "Bruna Takahashi",
        avatarUrl: "https://img.example.com/bruna.png"
      });
      db.seedProfile({
        id: "prof_1",
        userId: "user_1",
        username: "hugo_tt",
        city: "Rio",
        state: "RJ",
        country: "Brazil",
        instagramUrl: null,
        description: null,
        preferredLocale: "en",
        status: "ACTIVE",
        visibility: "PUBLIC",
        createdAt: new Date(),
        updatedAt: new Date()
      });
      db.seedProfile({
        id: "prof_2",
        userId: "user_2",
        username: "bruna_tt",
        city: "Sao Paulo",
        state: "SP",
        country: "Brazil",
        instagramUrl: null,
        description: null,
        preferredLocale: "en",
        status: "ACTIVE",
        visibility: "PUBLIC",
        createdAt: new Date(),
        updatedAt: new Date()
      });

      // user_1 follows bruna_tt
      const followRes = await app.inject({
        method: "POST",
        url: "/api/v1/profiles/bruna_tt/follow",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(followRes.statusCode).toBe(200);
      expect(followRes.json()).toEqual({
        following: true,
        followersCount: 1,
        followingCount: 0
      });

      // Public profile reflects followersCount & isFollowing for user_1
      const profileRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/bruna_tt",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(profileRes.statusCode).toBe(200);
      expect(profileRes.json().followersCount).toBe(1);
      expect(profileRes.json().isFollowing).toBe(true);

      // Followers list on bruna_tt shows hugo_tt
      const followersRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/bruna_tt/followers",
        headers: { authorization: "Bearer token_user_2" }
      });
      expect(followersRes.statusCode).toBe(200);
      expect(followersRes.json().items).toHaveLength(1);
      expect(followersRes.json().items[0]).toMatchObject({
        username: "hugo_tt",
        fullName: "Hugo Calderano",
        avatarUrl: "https://img.example.com/hugo.png",
        isSelf: false
      });

      // Following list on hugo_tt shows bruna_tt
      const followingRes = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/hugo_tt/following",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(followingRes.statusCode).toBe(200);
      expect(followingRes.json().items).toHaveLength(1);
      expect(followingRes.json().items[0]).toMatchObject({
        username: "bruna_tt",
        isFollowing: true
      });

      // bruna_tt removes hugo_tt as a follower
      const removeRes = await app.inject({
        method: "DELETE",
        url: "/api/v1/profiles/me/followers/hugo_tt",
        headers: { authorization: "Bearer token_user_2" }
      });
      expect(removeRes.statusCode).toBe(200);
      expect(removeRes.json()).toEqual({
        removed: true,
        followersCount: 0,
        followingCount: 0
      });

      // user_1 re-follows then unfollows
      await app.inject({
        method: "POST",
        url: "/api/v1/profiles/bruna_tt/follow",
        headers: { authorization: "Bearer token_user_1" }
      });
      const unfollowRes = await app.inject({
        method: "DELETE",
        url: "/api/v1/profiles/bruna_tt/follow",
        headers: { authorization: "Bearer token_user_1" }
      });
      expect(unfollowRes.statusCode).toBe(200);
      expect(unfollowRes.json()).toEqual({
        following: false,
        followersCount: 0,
        followingCount: 0
      });

      // user_1 updates autoImportTournamentResults and showClubsOnProfile on /profiles/me without leaking publicly
      const prefRes = await app.inject({
        method: "PUT",
        url: "/api/v1/profiles/me",
        headers: { authorization: "Bearer token_user_1" },
        payload: {
          autoImportTournamentResults: false,
          showClubsOnProfile: false
        }
      });
      expect(prefRes.statusCode).toBe(200);
      expect(prefRes.json().autoImportTournamentResults).toBe(false);
      expect(prefRes.json().showClubsOnProfile).toBe(false);

      const publicCheck = await app.inject({
        method: "GET",
        url: "/api/v1/profiles/hugo_tt"
      });
      expect(publicCheck.statusCode).toBe(200);
      expect(publicCheck.json()).not.toHaveProperty("autoImportTournamentResults");
      expect(publicCheck.json()).not.toHaveProperty("showClubsOnProfile");
    });
  });
});
