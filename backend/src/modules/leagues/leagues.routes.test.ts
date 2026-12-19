import { randomUUID } from "node:crypto";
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
import { registerWalletRoutes } from "../wallet/wallet.routes.js";
import type { LedgerEntryType } from "../wallet/wallet.types.js";
import { registerLeaguesRoutes } from "./leagues.routes.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  type LeagueBillingStatus,
  type LeagueMatchFormat,
  type LeagueMemberRole,
  type LeaguePlayerInviteStatus,
  type LeaguePlayerLinkStatus,
  type LeagueVisibility,
  type PointSchemeRules,
  type TournamentCategoryEntryStatus,
  type TournamentMode,
  type TournamentStatus
} from "./leagues.types.js";

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const createInMemoryLeaguesPrisma = () => {
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_${seq++}`;

  const users = new Map([
    [
      "user_owner",
      {
        id: "user_owner",
        clerkUserId: "clerk_owner",
        email: "owner@example.com",
        role: "USER" as const,
        firstName: "Rafael",
        lastName: "Mendes",
        fullName: "Rafael Mendes",
        avatarUrl: null,
        profile: { username: "rafael_owner" }
      }
    ],
    [
      "user_other",
      {
        id: "user_other",
        clerkUserId: "clerk_other",
        email: "other@example.com",
        role: "USER" as const,
        firstName: "Other",
        lastName: "User",
        fullName: "Other User",
        avatarUrl: null,
        profile: { username: "other_user" }
      }
    ]
  ]);

  const wallets = new Map<
    string,
    { id: string; userId: string; currentBalance: number; createdAt: Date; updatedAt: Date }
  >([
    [
      "user_owner",
      {
        id: "wallet_owner",
        userId: "user_owner",
        currentBalance: 1000,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ],
    [
      "user_other",
      {
        id: "wallet_other",
        userId: "user_other",
        currentBalance: 50,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ]
  ]);

  const ledgerEntries: Array<{
    id: string;
    walletId: string;
    type: LedgerEntryType;
    amount: number;
    referenceType: string | null;
    referenceId: string | null;
    description: string | null;
    createdAt: Date;
  }> = [
    {
      id: "le_seed_owner",
      walletId: "wallet_owner",
      type: "CREDIT",
      amount: 1000,
      referenceType: "SEED",
      referenceId: "seed_owner",
      description: "Initial test balance",
      createdAt: new Date()
    },
    {
      id: "le_seed_other",
      walletId: "wallet_other",
      type: "CREDIT",
      amount: 50,
      referenceType: "SEED",
      referenceId: "seed_other",
      description: "Initial test balance",
      createdAt: new Date()
    }
  ];

  type StoredLeague = {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    logoUrl: string | null;
    ownerId: string;
    visibility: LeagueVisibility;
    monthlyCoinCost: number;
    billingStatus: LeagueBillingStatus;
    lastBilledAt: Date | null;
    billingExpiresAt: Date | null;
    billingCycleKey: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredMember = {
    id: string;
    leagueId: string;
    userId: string;
    role: LeagueMemberRole;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredSeason = {
    id: string;
    leagueId: string;
    name: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredCategory = {
    id: string;
    seasonId: string;
    code: string;
    name: string;
    description: string | null;
    displayOrder: number;
    awardsYearEndPrizes: boolean;
    matchFormat: LeagueMatchFormat;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredScheme = {
    id: string;
    leagueId: string;
    name: string;
    isDefault: boolean;
    rules: PointSchemeRules;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredPlayer = {
    id: string;
    leagueId: string;
    displayName: string;
    normalizedName: string;
    clubName: string | null;
    affiliation: string | null;
    countryCode: string | null;
    userId: string | null;
    linkStatus: LeaguePlayerLinkStatus;
    showOnProfile: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredTournament = {
    id: string;
    leagueId: string;
    seasonId: string;
    eventId: string | null;
    createdById: string;
    stageNumber: number | null;
    name: string;
    location: string | null;
    startsAt: Date;
    status: TournamentStatus;
    mode: TournamentMode;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredEntry = {
    id: string;
    tournamentId: string;
    categoryId: string;
    status: TournamentCategoryEntryStatus;
    pointSchemeSnapshot: PointSchemeRules;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredResult = {
    id: string;
    tournamentCategoryEntryId: string;
    leaguePlayerId: string;
    partnerPlayerId: string | null;
    placement: number;
    pointsAwarded: number;
    isWalkover: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
  type StoredInvite = {
    id: string;
    leaguePlayerId: string;
    invitedUserId: string;
    invitedByUserId: string;
    status: LeaguePlayerInviteStatus;
    respondedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  };

  const leagues: StoredLeague[] = [];
  const members: StoredMember[] = [];
  const seasons: StoredSeason[] = [];
  const categories: StoredCategory[] = [];
  const schemes: StoredScheme[] = [];
  const players: StoredPlayer[] = [];
  const invites: StoredInvite[] = [];
  const tournaments: StoredTournament[] = [];
  const entries: StoredEntry[] = [];
  const results: StoredResult[] = [];

  const buildProfileRecord = (userId: string) => {
    const u = users.get(userId);
    if (!u?.profile) return null;
    return {
      id: `prof_${u.id}`,
      userId: u.id,
      username: u.profile.username,
      city: "São Paulo",
      state: "SP",
      country: "BR",
      instagramUrl: null,
      description: null,
      preferredLocale: "pt-BR" as const,
      status: "ACTIVE" as const,
      visibility: "PUBLIC" as const,
      gripStyle: null,
      dominantHand: null,
      playStyle: null,
      category: null,
      hasNoRating: true,
      autoImportTournamentResults: userId === "user_owner",
      showClubsOnProfile: true,
      completionRewardGrantedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ratings: [],
      bestResults: [],
      user: {
        firstName: u.firstName,
        lastName: u.lastName,
        fullName: u.fullName,
        avatarUrl: u.avatarUrl,
        _count: { followers: 0, following: 0 }
      }
    };
  };

  const hydratePlayer = (p: StoredPlayer) => {
    const u = p.userId ? users.get(p.userId) ?? null : null;
    const pendingInv = invites
      .filter(
        (inv) =>
          inv.leaguePlayerId === p.id && inv.status === "PENDING"
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

    return {
      ...p,
      showOnProfile: p.showOnProfile ?? true,
      user: u
        ? {
            firstName: u.firstName,
            lastName: u.lastName,
            fullName: u.fullName,
            avatarUrl: u.avatarUrl,
            profile: u.profile
          }
        : null,
      invites: pendingInv ? [{ id: pendingInv.id }] : []
    };
  };

  const hydrateInvite = (inv: StoredInvite) => {
    const p = players.find((item) => item.id === inv.leaguePlayerId)!;
    const l = leagues.find((item) => item.id === p.leagueId)!;
    const invitedU = users.get(inv.invitedUserId) ?? null;
    const invitedByU = users.get(inv.invitedByUserId) ?? null;

    return {
      ...inv,
      leaguePlayer: {
        id: p.id,
        displayName: p.displayName,
        clubName: p.clubName,
        league: {
          id: l.id,
          slug: l.slug,
          name: l.name,
          logoUrl: l.logoUrl
        }
      },
      invitedUser: invitedU
        ? { profile: invitedU.profile }
        : null,
      invitedBy: invitedByU
        ? {
            firstName: invitedByU.firstName,
            lastName: invitedByU.lastName,
            fullName: invitedByU.fullName
          }
        : null
    };
  };

  const hydrateStage = (t: StoredTournament) => ({
    ...t,
    categoryEntries: entries
      .filter((e) => e.tournamentId === t.id)
      .map((e) => ({
        ...e,
        _count: {
          results: results.filter((r) => r.tournamentCategoryEntryId === e.id).length
        }
      }))
  });

  const hydrateLeague = (l: StoredLeague) => ({
    ...l,
    members: members
      .filter((m) => m.leagueId === l.id)
      .map((m) => {
        const u = users.get(m.userId);
        return {
          ...m,
          user: u
            ? {
                firstName: u.firstName,
                lastName: u.lastName,
                fullName: u.fullName,
                avatarUrl: u.avatarUrl,
                profile: u.profile
              }
            : null
        };
      }),
    seasons: seasons
      .filter((s) => s.leagueId === l.id)
      .map((s) => ({
        ...s,
        categories: categories
          .filter((c) => c.seasonId === s.id)
          .sort((a, b) => a.displayOrder - b.displayOrder)
      })),
    pointSchemes: schemes.filter((ps) => ps.leagueId === l.id),
    tournaments: tournaments
      .filter((t) => t.leagueId === l.id)
      .map(hydrateStage),
    _count: {
      players: players.filter((p) => p.leagueId === l.id).length
    }
  });

  const hydrateResult = (r: StoredResult) => {
    const p1 = players.find((p) => p.id === r.leaguePlayerId)!;
    const p2 = r.partnerPlayerId
      ? players.find((p) => p.id === r.partnerPlayerId) ?? null
      : null;
    return {
      ...r,
      leaguePlayer: { displayName: p1.displayName, clubName: p1.clubName },
      partnerPlayer: p2
        ? { displayName: p2.displayName, clubName: p2.clubName }
        : null
    };
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const prismaMock: any = {
    $queryRaw: async () => [],
    $transaction: async <T>(fn: (tx: typeof prismaMock) => Promise<T>) =>
      fn(prismaMock),
    user: {
      findUnique: async ({ where }: { where: { id?: string; clerkUserId?: string } }) => {
        for (const user of users.values()) {
          if (where.id && user.id === where.id) return user;
          if (where.clerkUserId && user.clerkUserId === where.clerkUserId) return user;
        }
        return null;
      }
    },
    profile: {
      findUnique: async ({
        where
      }: {
        where: { username?: string; userId?: string };
      }) => {
        for (const user of users.values()) {
          if (where.userId && user.id === where.userId) {
            return buildProfileRecord(user.id);
          }
          if (where.username && user.profile?.username === where.username) {
            return buildProfileRecord(user.id);
          }
        }
        return null;
      },
      findFirst: async ({
        where
      }: {
        where: { username?: string; status?: string };
      }) => {
        for (const user of users.values()) {
          if (where.username && user.profile?.username === where.username) {
            return buildProfileRecord(user.id);
          }
        }
        return null;
      }
    },
    clubMember: {
      findMany: async () => []
    },
    wallet: {
      findUnique: async ({ where }: { where: { userId?: string; id?: string } }) => {
        for (const w of wallets.values()) {
          if (where.userId && w.userId === where.userId) return w;
          if (where.id && w.id === where.id) return w;
        }
        return null;
      },
      upsert: async ({ where, create }: { where: { userId: string }; create: { userId: string } }) => {
        const existing = wallets.get(where.userId);
        if (existing) return existing;
        const w = {
          id: nextId("wallet"),
          userId: create.userId,
          currentBalance: 0,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        wallets.set(create.userId, w);
        return w;
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: { currentBalance: number };
      }) => {
        for (const w of wallets.values()) {
          if (w.id === where.id) {
            w.currentBalance = data.currentBalance;
            w.updatedAt = new Date();
            return w;
          }
        }
        throw new Error("Wallet not found");
      }
    },
    ledgerEntry: {
      findFirst: async ({
        where
      }: {
        where: { walletId: string; referenceType?: string; referenceId: string };
      }) =>
        ledgerEntries.find(
          (e) =>
            e.walletId === where.walletId &&
            e.referenceId === where.referenceId &&
            (where.referenceType === undefined ||
              e.referenceType === where.referenceType)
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
      create: async ({ data }: { data: Omit<(typeof ledgerEntries)[number], "id" | "createdAt"> }) => {
        const entry = {
          id: nextId("le"),
          ...data,
          createdAt: new Date()
        };
        ledgerEntries.push(entry);
        return entry;
      },
      findMany: async ({ where }: { where: { walletId: string } }) =>
        ledgerEntries.filter((e) => e.walletId === where.walletId),
      count: async ({ where }: { where: { walletId: string } }) =>
        ledgerEntries.filter((e) => e.walletId === where.walletId).length
    },
    league: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const league: StoredLeague = {
          id: nextId("league"),
          slug: data.slug as string,
          name: data.name as string,
          description: (data.description as string | null) ?? null,
          logoUrl: (data.logoUrl as string | null) ?? null,
          ownerId: data.ownerId as string,
          visibility: data.visibility as LeagueVisibility,
          monthlyCoinCost: data.monthlyCoinCost as number,
          billingStatus: data.billingStatus as LeagueBillingStatus,
          lastBilledAt: data.lastBilledAt as Date,
          billingExpiresAt: data.billingExpiresAt as Date,
          billingCycleKey: data.billingCycleKey as string,
          createdAt: now,
          updatedAt: now
        };
        leagues.push(league);

        const memCreate = (data.members as { create: { userId: string; role: LeagueMemberRole } }).create;
        members.push({
          id: nextId("lm"),
          leagueId: league.id,
          userId: memCreate.userId,
          role: memCreate.role,
          createdAt: now,
          updatedAt: now
        });

        const seasonCreate = (data.seasons as { create: { name: string; isActive: boolean } }).create;
        seasons.push({
          id: nextId("season"),
          leagueId: league.id,
          name: seasonCreate.name,
          isActive: seasonCreate.isActive,
          createdAt: now,
          updatedAt: now
        });

        const schemeCreate = (data.pointSchemes as { create: { name: string; isDefault: boolean; rules: PointSchemeRules } }).create;
        schemes.push({
          id: nextId("ps"),
          leagueId: league.id,
          name: schemeCreate.name,
          isDefault: schemeCreate.isDefault,
          rules: schemeCreate.rules,
          createdAt: now,
          updatedAt: now
        });

        return hydrateLeague(league);
      },
      findFirst: async ({ where }: { where: { OR?: Array<{ slug?: string; id?: string }> } }) => {
        const found = leagues.find((l) =>
          where.OR?.some(
            (clause) =>
              (clause.slug && l.slug === clause.slug) ||
              (clause.id && l.id === clause.id)
          )
        );
        return found ? hydrateLeague(found) : null;
      },
      findMany: async ({ where }: { where?: Record<string, unknown> }) => {
        let matched = leagues.slice();
        if (where?.visibility) {
          matched = matched.filter((l) => l.visibility === where.visibility);
        }
        if (where?.OR && Array.isArray(where.OR)) {
          matched = matched.filter((l) =>
            (where.OR as Array<Record<string, unknown>>).some((clause) => {
              if (clause.ownerId && l.ownerId === clause.ownerId) return true;
              if (
                clause.members &&
                members.some(
                  (m) =>
                    m.leagueId === l.id &&
                    m.userId === ((clause.members as { some: { userId: string } }).some.userId)
                )
              ) {
                return true;
              }
              return false;
            })
          );
        }
        return matched.map((l) => ({
          ...l,
          _count: {
            seasons: seasons.filter((s) => s.leagueId === l.id).length,
            tournaments: tournaments.filter((t) => t.leagueId === l.id).length,
            players: players.filter((p) => p.leagueId === l.id).length
          }
        }));
      },
      count: async () => leagues.filter((l) => l.visibility === "PUBLIC").length,
      update: async ({ where, data }: { where: { id: string }; data: Partial<StoredLeague> }) => {
        const l = leagues.find((item) => item.id === where.id)!;
        Object.assign(l, data, { updatedAt: new Date() });
        return hydrateLeague(l);
      },
      deleteMany: async ({ where }: { where: { id: string } }) => {
        const idx = leagues.findIndex((item) => item.id === where.id);
        if (idx < 0) return { count: 0 };
        leagues.splice(idx, 1);
        return { count: 1 };
      }
    },
    leagueSeason: {
      findFirst: async ({ where }: { where: { id: string; leagueId: string } }) => {
        const s = seasons.find(
          (item) => item.id === where.id && item.leagueId === where.leagueId
        );
        if (!s) return null;
        return {
          ...s,
          categories: categories.filter((c) => c.seasonId === s.id)
        };
      },
      updateMany: async () => ({ count: 0 }),
      create: async ({ data }: { data: { leagueId: string; name: string; isActive: boolean } }) => {
        const now = new Date();
        const s: StoredSeason = {
          id: nextId("season"),
          ...data,
          createdAt: now,
          updatedAt: now
        };
        seasons.push(s);
        return { ...s, categories: [] };
      },
      deleteMany: async ({ where }: { where: { id: string; leagueId: string } }) => {
        const idx = seasons.findIndex(
          (s) => s.id === where.id && s.leagueId === where.leagueId
        );
        if (idx < 0) return { count: 0 };
        seasons.splice(idx, 1);
        return { count: 1 };
      }
    },
    leagueCategory: {
      create: async ({
        data
      }: {
        data: Omit<StoredCategory, "id" | "createdAt" | "updatedAt">;
      }) => {
        const now = new Date();
        const c: StoredCategory = {
          id: nextId("cat"),
          ...data,
          createdAt: now,
          updatedAt: now
        };
        categories.push(c);
        return c;
      },
      findFirst: async ({ where }: { where: { id: string } }) =>
        categories.find((c) => c.id === where.id) ?? null,
      deleteMany: async ({ where }: { where: { id: string; seasonId: string } }) => {
        const idx = categories.findIndex(
          (c) => c.id === where.id && c.seasonId === where.seasonId
        );
        if (idx < 0) return { count: 0 };
        categories.splice(idx, 1);
        return { count: 1 };
      }
    },
    leaguePlayer: {
      findMany: async ({
        where
      }: {
        where: {
          leagueId?: string;
          userId?: string;
          linkStatus?: LeaguePlayerLinkStatus;
          id?: { in: string[] };
        };
      }) => {
        let matched = players.slice();
        if (where.leagueId) {
          matched = matched.filter((p) => p.leagueId === where.leagueId);
        }
        if (where.userId) {
          matched = matched.filter((p) => p.userId === where.userId);
        }
        if (where.linkStatus) {
          matched = matched.filter((p) => p.linkStatus === where.linkStatus);
        }
        if (where.id?.in) {
          matched = matched.filter((p) => where.id!.in.includes(p.id));
        }
        return matched.map((p) => {
          const leagueObj = leagues.find((l) => l.id === p.leagueId)!;
          return {
            ...hydratePlayer(p),
            league: {
              ...leagueObj,
              members: members.filter((m) => m.leagueId === leagueObj.id),
              seasons: seasons
                .filter((s) => s.leagueId === leagueObj.id)
                .map((s) => ({
                  ...s,
                  categories: categories
                    .filter((c) => c.seasonId === s.id)
                    .sort((a, b) => a.displayOrder - b.displayOrder)
                }))
            }
          };
        });
      },
      findFirst: async ({
        where
      }: {
        where: {
          id?: string | { not: string };
          leagueId?: string;
          userId?: string;
          linkStatus?: LeaguePlayerLinkStatus;
        };
      }) => {
        const found = players.find((p) => {
          if (where.leagueId !== undefined && p.leagueId !== where.leagueId) return false;
          if (typeof where.id === "string" && p.id !== where.id) return false;
          if (
            typeof where.id === "object" &&
            where.id !== null &&
            "not" in where.id &&
            p.id === where.id.not
          ) {
            return false;
          }
          if (where.userId !== undefined && p.userId !== where.userId) {
            return false;
          }
          if (
            where.linkStatus !== undefined &&
            p.linkStatus !== where.linkStatus
          ) {
            return false;
          }
          return true;
        });
        if (!found) return null;
        return hydratePlayer(found);
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const found = players.find((p) => p.id === where.id)!;
        return hydratePlayer(found);
      },
      create: async ({
        data
      }: {
        data: Omit<StoredPlayer, "id" | "userId" | "linkStatus" | "createdAt" | "updatedAt">;
      }) => {
        const now = new Date();
        const p: StoredPlayer = {
          id: nextId("lp"),
          ...data,
          userId: null,
          linkStatus: "UNLINKED",
          showOnProfile: true,
          createdAt: now,
          updatedAt: now
        };
        players.push(p);
        return hydratePlayer(p);
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: Partial<StoredPlayer>;
      }) => {
        const p = players.find((item) => item.id === where.id)!;
        Object.assign(p, data, { updatedAt: new Date() });
        return hydratePlayer(p);
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = players.findIndex((p) => p.id === where.id);
        if (idx >= 0) players.splice(idx, 1);
      },
      deleteMany: async ({ where }: { where: { id: string; leagueId: string } }) => {
        const idx = players.findIndex((p) => p.id === where.id && p.leagueId === where.leagueId);
        if (idx < 0) return { count: 0 };
        players.splice(idx, 1);
        return { count: 1 };
      }
    },
    leaguePlayerInvite: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const inv = invites.find((item) => item.id === where.id);
        if (!inv) return null;
        const p = players.find((item) => item.id === inv.leaguePlayerId)!;
        return {
          ...hydrateInvite(inv),
          leaguePlayer: {
            ...hydrateInvite(inv).leaguePlayer,
            leagueId: p.leagueId
          }
        };
      },
      findMany: async ({
        where
      }: {
        where: {
          invitedUserId?: string;
          leaguePlayerId?: string;
          status?: LeaguePlayerInviteStatus;
        };
      }) =>
        invites
          .filter((inv) => {
            if (
              where.invitedUserId !== undefined &&
              inv.invitedUserId !== where.invitedUserId
            ) {
              return false;
            }
            if (
              where.leaguePlayerId !== undefined &&
              inv.leaguePlayerId !== where.leaguePlayerId
            ) {
              return false;
            }
            if (where.status !== undefined && inv.status !== where.status) {
              return false;
            }
            return true;
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map(hydrateInvite),
      create: async ({
        data
      }: {
        data: Omit<StoredInvite, "id" | "respondedAt" | "createdAt" | "updatedAt">;
      }) => {
        const now = new Date();
        const inv: StoredInvite = {
          id: nextId("lpi"),
          ...data,
          respondedAt: null,
          createdAt: now,
          updatedAt: now
        };
        invites.push(inv);
        return hydrateInvite(inv);
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: Partial<StoredInvite>;
      }) => {
        const inv = invites.find((item) => item.id === where.id)!;
        Object.assign(inv, data, { updatedAt: new Date() });
        return hydrateInvite(inv);
      },
      updateMany: async ({
        where,
        data
      }: {
        where: {
          leaguePlayerId?: string;
          status?: LeaguePlayerInviteStatus;
          id?: { not: string };
        };
        data: Partial<StoredInvite>;
      }) => {
        let count = 0;
        for (const inv of invites) {
          if (
            where.leaguePlayerId !== undefined &&
            inv.leaguePlayerId !== where.leaguePlayerId
          ) {
            continue;
          }
          if (where.status !== undefined && inv.status !== where.status) {
            continue;
          }
          if (where.id?.not && inv.id === where.id.not) {
            continue;
          }
          Object.assign(inv, data, { updatedAt: new Date() });
          count += 1;
        }
        return { count };
      }
    },
    tournament: {
      create: async ({
        data
      }: {
        data: Omit<StoredTournament, "id" | "createdAt" | "updatedAt">;
      }) => {
        const now = new Date();
        const t: StoredTournament = {
          id: nextId("stage"),
          ...data,
          createdAt: now,
          updatedAt: now
        };
        tournaments.push(t);
        return hydrateStage(t);
      },
      findFirst: async ({ where }: { where: { id: string; leagueId: string } }) => {
        const t = tournaments.find(
          (item) => item.id === where.id && item.leagueId === where.leagueId
        );
        return t ? hydrateStage(t) : null;
      },
      findMany: async ({ where }: { where: { leagueId: string; seasonId: string } }) =>
        tournaments
          .filter(
            (t) =>
              t.leagueId === where.leagueId &&
              t.seasonId === where.seasonId &&
              t.status !== "CANCELLED"
          )
          .map(hydrateStage),
      update: async ({ where, data }: { where: { id: string }; data: Partial<StoredTournament> }) => {
        const t = tournaments.find((item) => item.id === where.id)!;
        Object.assign(t, data, { updatedAt: new Date() });
        return hydrateStage(t);
      },
      deleteMany: async ({
        where
      }: {
        where: { id?: string; leagueId?: string; seasonId?: string };
      }) => {
        let count = 0;
        for (let i = tournaments.length - 1; i >= 0; i -= 1) {
          const t = tournaments[i]!;
          if (where.id && t.id !== where.id) continue;
          if (where.leagueId && t.leagueId !== where.leagueId) continue;
          if (where.seasonId && t.seasonId !== where.seasonId) continue;
          tournaments.splice(i, 1);
          count += 1;
        }
        return { count };
      }
    },
    tournamentCategoryEntry: {
      upsert: async ({
        where,
        update,
        create
      }: {
        where: { tournamentId_categoryId: { tournamentId: string; categoryId: string } };
        update: { status: TournamentCategoryEntryStatus; pointSchemeSnapshot: PointSchemeRules };
        create: {
          tournamentId: string;
          categoryId: string;
          status: TournamentCategoryEntryStatus;
          pointSchemeSnapshot: PointSchemeRules;
        };
      }) => {
        const existing = entries.find(
          (e) =>
            e.tournamentId === where.tournamentId_categoryId.tournamentId &&
            e.categoryId === where.tournamentId_categoryId.categoryId
        );
        if (existing) {
          existing.status = update.status;
          existing.pointSchemeSnapshot = update.pointSchemeSnapshot;
          existing.updatedAt = new Date();
          return existing;
        }
        const now = new Date();
        const entry: StoredEntry = {
          id: nextId("tce"),
          ...create,
          createdAt: now,
          updatedAt: now
        };
        entries.push(entry);
        return entry;
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const entry = entries.find((e) => e.id === where.id)!;
        return {
          ...entry,
          results: results
            .filter((r) => r.tournamentCategoryEntryId === entry.id)
            .map(hydrateResult)
        };
      },
      findMany: async ({
        where
      }: {
        where: {
          categoryId?: string | { in: string[] };
          tournamentId: { in: string[] };
        };
      }) =>
        entries
          .filter((e) => {
            if (!where.tournamentId.in.includes(e.tournamentId)) return false;
            if (typeof where.categoryId === "string") {
              return e.categoryId === where.categoryId;
            }
            if (
              where.categoryId &&
              typeof where.categoryId === "object" &&
              "in" in where.categoryId
            ) {
              return where.categoryId.in.includes(e.categoryId);
            }
            return true;
          })
          .map((e) => {
            const t = tournaments.find((st) => st.id === e.tournamentId)!;
            return {
              ...e,
              tournament: {
                stageNumber: t.stageNumber,
                name: t.name,
                startsAt: t.startsAt,
                status: t.status
              },
              results: results
                .filter((r) => r.tournamentCategoryEntryId === e.id)
                .map(hydrateResult)
            };
          })
    },
    tournamentResult: {
      deleteMany: async ({ where }: { where: { tournamentCategoryEntryId: string } }) => {
        for (let i = results.length - 1; i >= 0; i -= 1) {
          if (results[i]!.tournamentCategoryEntryId === where.tournamentCategoryEntryId) {
            results.splice(i, 1);
          }
        }
      },
      createMany: async ({
        data
      }: {
        data: Array<Omit<StoredResult, "id" | "createdAt" | "updatedAt">>;
      }) => {
        const now = new Date();
        for (const row of data) {
          results.push({
            id: nextId("tr"),
            ...row,
            createdAt: now,
            updatedAt: now
          });
        }
      },
      findMany: async ({
        where
      }: {
        where: { OR: Array<{ leaguePlayerId?: string; partnerPlayerId?: string }> };
      }) =>
        results
          .filter((r) =>
            where.OR.some(
              (c) =>
                (c.leaguePlayerId && r.leaguePlayerId === c.leaguePlayerId) ||
                (c.partnerPlayerId && r.partnerPlayerId === c.partnerPlayerId)
            )
          )
          .map((r) => {
            const entry = entries.find((e) => e.id === r.tournamentCategoryEntryId)!;
            const t = tournaments.find((st) => st.id === entry.tournamentId)!;
            const cat = categories.find((c) => c.id === entry.categoryId)!;
            return {
              ...r,
              tournamentCategoryEntry: {
                tournament: { id: t.id, name: t.name, stageNumber: t.stageNumber },
                category: { id: cat.id, name: cat.name }
              }
            };
          }),
      update: async ({ where, data }: { where: { id: string }; data: Partial<StoredResult> }) => {
        const row = results.find((r) => r.id === where.id)!;
        Object.assign(row, data, { updatedAt: new Date() });
        return row;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = results.findIndex((r) => r.id === where.id);
        if (idx >= 0) results.splice(idx, 1);
      }
    },
    notification: {
      upsert: async ({
        create
      }: {
        create: Record<string, unknown>;
      }) => ({
        id: nextId("notif"),
        userId: String(create.userId ?? ""),
        actorUserId: (create.actorUserId as string | null) ?? null,
        actor: null,
        type: String(create.type ?? "LEAGUE_PLAYER_INVITE"),
        actionStatus: String(create.actionStatus ?? "NONE"),
        entityType: (create.entityType as string | null) ?? null,
        entityId: (create.entityId as string | null) ?? null,
        payload: (create.payload as Record<string, unknown>) ?? {},
        readAt: null,
        actedAt: null,
        createdAt: new Date(),
        updatedAt: new Date()
      }),
      create: async ({
        data
      }: {
        data: Record<string, unknown>;
      }) => ({
        id: nextId("notif"),
        userId: String(data.userId ?? ""),
        actorUserId: (data.actorUserId as string | null) ?? null,
        actor: null,
        type: String(data.type ?? "LEAGUE_PLAYER_INVITE"),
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

  return { prismaMock: prismaMock as unknown as PrismaClient, wallets };
};

describe("Leagues API routes", () => {
  let app: ReturnType<typeof Fastify>;
  let wallets: Map<string, { currentBalance: number }>;

  beforeEach(async () => {
    const mock = createInMemoryLeaguesPrisma();
    wallets = mock.wallets;

    app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.decorate("config", testEnv);
    app.decorate("prisma", mock.prismaMock);

    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(authPlugin, {
      verifyAuthToken: async (token: string) => {
        if (token === "token-owner") return { sub: "clerk_owner" };
        if (token === "token-other") return { sub: "clerk_other" };
        throw new Error("Invalid token");
      }
    });
    await app.register(registerWalletRoutes, { prefix: "/api/v1/wallet" });
    await app.register(registerLeaguesRoutes, { prefix: "/api/v1/leagues" });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("runs full league lifecycle: create (200 coins), category, stage (100 coins), publish results, standings & merge", async () => {
    // 1. Insufficient balance returns 409 INSUFFICIENT_BALANCE
    const brokeCreate = await app.inject({
      method: "POST",
      url: "/api/v1/leagues",
      headers: { authorization: "Bearer token-other" },
      payload: {
        name: "Broke League",
        visibility: "PUBLIC",
        idempotencyKey: randomUUID()
      }
    });
    expect(brokeCreate.statusCode).toBe(409);
    expect(brokeCreate.json().error.code).toBe("INSUFFICIENT_BALANCE");

    // 2. Owner creates league (debits 200 coins -> 800 remaining)
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/leagues",
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Liga Nipo Teste",
        slug: "liga-nipo-teste",
        visibility: "PUBLIC",
        initialSeasonName: "2026",
        idempotencyKey: randomUUID()
      }
    });
    expect(createRes.statusCode).toBe(201);
    const league = createRes.json();
    expect(league.monthlyCoinCost).toBe(300);
    expect(league.billingStatus).toBe("ACTIVE");
    expect(wallets.get("user_owner")?.currentBalance).toBe(700);

    const seasonId = league.seasons[0].id;

    // 3. Create Doubles category
    const catRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/seasons/${seasonId}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        code: "DUPLAS",
        name: "Duplas Mistas",
        matchFormat: "DOUBLES",
        awardsYearEndPrizes: true
      }
    });
    expect(catRes.statusCode).toBe(201);
    const doublesCat = catRes.json();
    expect(doublesCat.matchFormat).toBe("DOUBLES");

    // 4. Create players (including a duplicate pair)
    const p1Res = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/players`,
      headers: { authorization: "Bearer token-owner" },
      payload: { displayName: "Kenji Takahashi", clubName: "Paulista" }
    });
    const p2Res = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/players`,
      headers: { authorization: "Bearer token-owner" },
      payload: { displayName: "Camila Ferreira", clubName: "Carioca" }
    });
    const pDupRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/players`,
      headers: { authorization: "Bearer token-owner" },
      payload: { displayName: "Kenji  Takahashi ", clubName: "Paulista" }
    });
    const p1 = p1Res.json();
    const p2 = p2Res.json();
    const pDup = pDupRes.json();

    // 5. Create Stage (debits 100 coins with 50-coin league discount -> 600 remaining)
    const stageRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        seasonId,
        stageNumber: 1,
        name: "1ª Etapa",
        startsAt: "2026-05-01T09:00:00.000Z",
        idempotencyKey: randomUUID()
      }
    });
    expect(stageRes.statusCode).toBe(201);
    const stage = stageRes.json();
    expect(wallets.get("user_owner")?.currentBalance).toBe(600);

    // 6. Publish Doubles results
    const pubRes = await app.inject({
      method: "PUT",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${doublesCat.id}/results`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        publishStage: true,
        results: [
          {
            leaguePlayerId: pDup.id,
            partnerPlayerId: p2.id,
            placement: 1,
            isWalkover: false
          }
        ]
      }
    });
    expect(pubRes.statusCode).toBe(200);
    expect(pubRes.json().results[0].pointsAwarded).toBe(150);

    // 7. Public standings shows both partners with 150 points
    const standingsRes = await app.inject({
      method: "GET",
      url: `/api/v1/leagues/liga-nipo-teste/standings?seasonId=${seasonId}&categoryId=${doublesCat.id}`
    });
    expect(standingsRes.statusCode).toBe(200);
    const standings = standingsRes.json();
    expect(standings.rows).toHaveLength(2);
    expect(standings.rows.every((r: { totalPoints: number }) => r.totalPoints === 150)).toBe(true);

    // 8. Merge duplicate pDup -> p1
    const previewRes = await app.inject({
      method: "GET",
      url: `/api/v1/leagues/${league.id}/players/merge-preview?sourcePlayerId=${pDup.id}&targetPlayerId=${p1.id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(previewRes.statusCode).toBe(200);
    expect(previewRes.json().sourceResultCount).toBe(1);

    const mergeRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/players/merge`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        sourcePlayerId: pDup.id,
        targetPlayerId: p1.id,
        conflictResolution: "KEEP_HIGHER_POINTS"
      }
    });
    expect(mergeRes.statusCode).toBe(200);
    expect(mergeRes.json().reassignedCount).toBe(1);

    // Standings now show canonical p1
    const afterMergeStandings = await app.inject({
      method: "GET",
      url: `/api/v1/leagues/liga-nipo-teste/standings?seasonId=${seasonId}&categoryId=${doublesCat.id}`
    });
    expect(
      afterMergeStandings.json().rows.some((r: { playerId: string }) => r.playerId === p1.id)
    ).toBe(true);
  });

  it("runs Part 2 invite, accept, decline, duplicate-link 409, unlink, and profile rankings privacy flow", async () => {
    // 1. Create PUBLIC league & PRIVATE league owned by user_owner
    const pubCreate = await app.inject({
      method: "POST",
      url: "/api/v1/leagues",
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Liga Aberta Part 2",
        slug: "liga-aberta-p2",
        visibility: "PUBLIC",
        initialSeasonName: "2026",
        idempotencyKey: randomUUID()
      }
    });
    expect(pubCreate.statusCode).toBe(201);
    const pubLeague = pubCreate.json();
    const pubSeasonId = pubLeague.seasons[0].id;

    const privCreate = await app.inject({
      method: "POST",
      url: "/api/v1/leagues",
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Liga Privada Part 2",
        slug: "liga-privada-p2",
        visibility: "PRIVATE",
        initialSeasonName: "2026",
        idempotencyKey: randomUUID()
      }
    });
    expect(privCreate.statusCode).toBe(201);
    const privLeague = privCreate.json();
    const privSeasonId = privLeague.seasons[0].id;

    // 2. Add categories, stages, players, and publish results in both leagues
    const pubCatRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${pubLeague.id}/seasons/${pubSeasonId}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        code: "ABS",
        name: "Absoluto",
        displayOrder: 1,
        awardsYearEndPrizes: true,
        matchFormat: "SINGLES"
      }
    });
    expect(pubCatRes.statusCode).toBe(201);
    const pubCat = pubCatRes.json();

    const privCatRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${privLeague.id}/seasons/${privSeasonId}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        code: "INT",
        name: "Interno",
        displayOrder: 1,
        awardsYearEndPrizes: false,
        matchFormat: "SINGLES"
      }
    });
    expect(privCatRes.statusCode).toBe(201);
    const privCat = privCatRes.json();

    const pPubMain = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${pubLeague.id}/players`,
        headers: { authorization: "Bearer token-owner" },
        payload: { displayName: "Other Main", clubName: "Club X" }
      })
    ).json();

    const pPubDup = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${pubLeague.id}/players`,
        headers: { authorization: "Bearer token-owner" },
        payload: { displayName: "Other Dup", clubName: "Club X" }
      })
    ).json();

    const pPriv = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${privLeague.id}/players`,
        headers: { authorization: "Bearer token-owner" },
        payload: {
          displayName: "Other Privado",
          username: "@other_user"
        }
      })
    ).json();
    expect(pPriv.linkStatus).toBe("PENDING");
    expect(pPriv.pendingInviteId).toBeTruthy();

    const pubStage = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${pubLeague.id}/stages`,
        headers: { authorization: "Bearer token-owner" },
        payload: {
          seasonId: pubSeasonId,
          stageNumber: 1,
          name: "Etapa 1 Pub",
          startsAt: "2026-06-01T10:00:00.000Z",
          idempotencyKey: randomUUID()
        }
      })
    ).json();

    const privStage = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${privLeague.id}/stages`,
        headers: { authorization: "Bearer token-owner" },
        payload: {
          seasonId: privSeasonId,
          stageNumber: 1,
          name: "Etapa 1 Priv",
          startsAt: "2026-06-02T10:00:00.000Z",
          idempotencyKey: randomUUID()
        }
      })
    ).json();

    await app.inject({
      method: "PUT",
      url: `/api/v1/leagues/${pubLeague.id}/stages/${pubStage.id}/categories/${pubCat.id}/results`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        publishStage: true,
        results: [{ leaguePlayerId: pPubMain.id, placement: 1, isWalkover: false }]
      }
    });

    await app.inject({
      method: "PUT",
      url: `/api/v1/leagues/${privLeague.id}/stages/${privStage.id}/categories/${privCat.id}/results`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        publishStage: true,
        results: [{ leaguePlayerId: pPriv.id, placement: 2, isWalkover: false }]
      }
    });

    // 3. Invite @other_user to pPubMain -> 201
    const inviteRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${pubLeague.id}/players/${pPubMain.id}/invite`,
      headers: { authorization: "Bearer token-owner" },
      payload: { username: "@other_user" }
    });
    expect(inviteRes.statusCode).toBe(201);
    const pubInvite = inviteRes.json().invite;
    expect(inviteRes.json().player.linkStatus).toBe("PENDING");

    // 4. Other user lists pending invites -> sees both public and private invites
    const myInvitesRes = await app.inject({
      method: "GET",
      url: "/api/v1/leagues/invites/me?status=PENDING",
      headers: { authorization: "Bearer token-other" }
    });
    expect(myInvitesRes.statusCode).toBe(200);
    expect(myInvitesRes.json().items).toHaveLength(2);

    // 5. Other user accepts both invites
    const acceptPub = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/invites/${pubInvite.id}/respond`,
      headers: { authorization: "Bearer token-other" },
      payload: { action: "ACCEPT" }
    });
    expect(acceptPub.statusCode).toBe(200);
    expect(acceptPub.json().player.linkStatus).toBe("ACCEPTED");

    const acceptPriv = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/invites/${pPriv.pendingInviteId}/respond`,
      headers: { authorization: "Bearer token-other" },
      payload: { action: "ACCEPT" }
    });
    expect(acceptPriv.statusCode).toBe(200);

    // 6. Inviting already-linked @other_user to pPubDup returns 409 with existingPlayerId
    const conflictInvite = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${pubLeague.id}/players/${pPubDup.id}/invite`,
      headers: { authorization: "Bearer token-owner" },
      payload: { username: "other_user" }
    });
    expect(conflictInvite.statusCode).toBe(409);
    expect(conflictInvite.json().error.code).toBe(
      "LEAGUE_PLAYER_USER_ALREADY_LINKED"
    );
    expect(conflictInvite.json().error.details.existingPlayerId).toBe(
      pPubMain.id
    );

    // 7. Profile league rankings visibility: anonymous sees only PUBLIC league; owner sees PUBLIC + PRIVATE
    const anonRankings = await app.inject({
      method: "GET",
      url: "/api/v1/leagues/profiles/other_user/rankings"
    });
    expect(anonRankings.statusCode).toBe(200);
    expect(anonRankings.json().items).toHaveLength(1);
    expect(anonRankings.json().items[0].leagueSlug).toBe("liga-aberta-p2");
    expect(anonRankings.json().items[0].recentPodiums).toHaveLength(1);
    expect(anonRankings.json().items[0].recentPodiums[0].placement).toBe(1);

    const selfRankings = await app.inject({
      method: "GET",
      url: "/api/v1/leagues/profiles/other_user/rankings",
      headers: { authorization: "Bearer token-other" }
    });
    expect(selfRankings.statusCode).toBe(200);
    expect(selfRankings.json().items).toHaveLength(2);
    expect(selfRankings.json().canManageVisibility).toBe(true);

    // 7b. Owner hides pPubMain on their profile -> hidden for anonymous, still visible for owner
    const hideLeagueRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/profiles/me/links/${pPubMain.id}`,
      headers: { authorization: "Bearer token-other" },
      payload: { showOnProfile: false }
    });
    expect(hideLeagueRes.statusCode).toBe(200);
    expect(hideLeagueRes.json().showOnProfile).toBe(false);

    const anonAfterHide = await app.inject({
      method: "GET",
      url: "/api/v1/leagues/profiles/other_user/rankings"
    });
    expect(anonAfterHide.statusCode).toBe(200);
    expect(anonAfterHide.json().items).toHaveLength(0);

    const selfAfterHide = await app.inject({
      method: "GET",
      url: "/api/v1/leagues/profiles/other_user/rankings",
      headers: { authorization: "Bearer token-other" }
    });
    expect(selfAfterHide.json().items).toHaveLength(2);
    expect(selfAfterHide.json().items.find((i: { leaguePlayerId: string }) => i.leaguePlayerId === pPubMain.id)?.showOnProfile).toBe(false);

    await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/profiles/me/links/${pPubMain.id}`,
      headers: { authorization: "Bearer token-other" },
      payload: { showOnProfile: true }
    });

    // 7c. Self-linking owner's own profile auto-accepts immediately
    const pOwnerSelf = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${pubLeague.id}/players`,
        headers: { authorization: "Bearer token-owner" },
        payload: { displayName: "Rafael Self", username: "@rafael_owner" }
      })
    ).json();
    expect(pOwnerSelf.linkStatus).toBe("ACCEPTED");

    // 8. Unlink pPubMain -> UNLINKED, then invite pPubDup & Decline -> DECLINED keeping standings
    const unlinkRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/leagues/${pubLeague.id}/players/${pPubMain.id}/link`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(unlinkRes.statusCode).toBe(200);
    expect(unlinkRes.json().linkStatus).toBe("UNLINKED");

    const reinviteDup = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${pubLeague.id}/players/${pPubDup.id}/invite`,
      headers: { authorization: "Bearer token-owner" },
      payload: { username: "other_user" }
    });
    expect(reinviteDup.statusCode).toBe(201);

    const declineDup = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/invites/${reinviteDup.json().invite.id}/respond`,
      headers: { authorization: "Bearer token-other" },
      payload: { action: "DECLINE" }
    });
    expect(declineDup.statusCode).toBe(200);
    expect(declineDup.json().player.linkStatus).toBe("DECLINED");

    // Standings in Liga Aberta Part 2 still show Other Main untouched
    const standingsAfterDecline = await app.inject({
      method: "GET",
      url: `/api/v1/leagues/liga-aberta-p2/standings?seasonId=${pubSeasonId}&categoryId=${pubCat.id}`
    });
    expect(standingsAfterDecline.statusCode).toBe(200);
    expect(standingsAfterDecline.json().rows).toHaveLength(1);
  });

  it("supports full CRUD on stages, seasons, categories, unlinked players (blocking 409 for linked users), and leagues", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/leagues",
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Liga CRUD",
        slug: "liga-crud",
        visibility: "PUBLIC",
        initialSeasonName: "2026",
        idempotencyKey: randomUUID()
      }
    });
    expect(createRes.statusCode).toBe(201);
    const league = createRes.json();

    // Create Season 2, Category, and Stage, then delete Stage & Season
    const s2Res = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/seasons`,
      headers: { authorization: "Bearer token-owner" },
      payload: { name: "2027", isActive: false }
    });
    expect(s2Res.statusCode).toBe(201);
    const season2 = s2Res.json();

    const stageRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        seasonId: season2.id,
        stageNumber: 1,
        name: "Etapa Temporaria",
        startsAt: "2027-03-01T10:00:00.000Z",
        mode: "MANAGED_BRACKET",
        idempotencyKey: randomUUID()
      }
    });
    expect(stageRes.statusCode).toBe(201);
    const stage = stageRes.json();

    const delStageRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delStageRes.statusCode).toBe(200);
    expect(delStageRes.json()).toEqual({ deleted: true, id: stage.id });

    const delSeasonRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/leagues/${league.id}/seasons/${season2.id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delSeasonRes.statusCode).toBe(200);

    // Create unlinked player -> update -> delete; linked ACCEPTED player -> 409 delete blocked
    const pUnlinked = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${league.id}/players`,
        headers: { authorization: "Bearer token-owner" },
        payload: { displayName: "Temp Player", clubName: "Club A" }
      })
    ).json();

    const updPlayer = await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/players/${pUnlinked.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { displayName: "Updated Temp Player", clubName: "Club B" }
    });
    expect(updPlayer.statusCode).toBe(200);
    expect(updPlayer.json().displayName).toBe("Updated Temp Player");

    const delUnlinked = await app.inject({
      method: "DELETE",
      url: `/api/v1/leagues/${league.id}/players/${pUnlinked.id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delUnlinked.statusCode).toBe(200);

    const pLinked = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${league.id}/players`,
        headers: { authorization: "Bearer token-owner" },
        payload: { displayName: "Linked User", username: "other_user" }
      })
    ).json();
    await app.inject({
      method: "POST",
      url: `/api/v1/leagues/invites/${pLinked.pendingInviteId}/respond`,
      headers: { authorization: "Bearer token-other" },
      payload: { action: "ACCEPT" }
    });

    const delLinked = await app.inject({
      method: "DELETE",
      url: `/api/v1/leagues/${league.id}/players/${pLinked.id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delLinked.statusCode).toBe(409);
    expect(delLinked.json().error.code).toBe(
      "LEAGUE_PLAYER_LINKED_DELETE_FORBIDDEN"
    );

    const delLeague = await app.inject({
      method: "DELETE",
      url: `/api/v1/leagues/${league.id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delLeague.statusCode).toBe(200);
  });
});
