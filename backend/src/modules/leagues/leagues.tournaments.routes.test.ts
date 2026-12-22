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
import type {
  SetScoreItem,
  StageSetRules,
  TournamentEngineStatus,
  TournamentFormat,
  TournamentMatchStageType,
  TournamentMatchStatus,
  TournamentSeedingMode
} from "./leagues.tournaments.types.js";
import {
  type LeagueBillingStatus,
  type LeagueMatchFormat,
  type LeagueMemberRole,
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

const createInMemoryTournamentsPrisma = () => {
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

  const wallets = new Map([
    [
      "user_owner",
      {
        id: "wallet_owner",
        userId: "user_owner",
        currentBalance: 1000,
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
      id: "le_init",
      walletId: "wallet_owner",
      type: "CREDIT",
      amount: 1000,
      referenceType: "SEED",
      referenceId: "seed_1",
      description: "Initial",
      createdAt: new Date()
    }
  ];

  const leagues: Array<{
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
  }> = [];

  const members: Array<{
    id: string;
    leagueId: string;
    userId: string;
    role: LeagueMemberRole;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const seasons: Array<{
    id: string;
    leagueId: string;
    name: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const categories: Array<{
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
  }> = [];

  const schemes: Array<{
    id: string;
    leagueId: string;
    name: string;
    isDefault: boolean;
    rules: PointSchemeRules;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const players: Array<{
    id: string;
    leagueId: string;
    displayName: string;
    normalizedName: string;
    clubName: string | null;
    affiliation: string | null;
    countryCode: string | null;
    userId: string | null;
    linkStatus: LeaguePlayerLinkStatus;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const tournaments: Array<{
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
  }> = [];

  const entries: Array<{
    id: string;
    tournamentId: string;
    categoryId: string;
    status: TournamentCategoryEntryStatus;
    pointSchemeSnapshot: PointSchemeRules;
    format: TournamentFormat | null;
    seedingMode: TournamentSeedingMode;
    hasThirdPlaceMatch: boolean;
    playersPerGroup: number | null;
    advancingPerGroup: number | null;
    stageSetRules: StageSetRules | null;
    engineStatus: TournamentEngineStatus;
    publishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const groups: Array<{
    id: string;
    tournamentCategoryEntryId: string;
    name: string;
    displayOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const participants: Array<{
    id: string;
    tournamentCategoryEntryId: string;
    leaguePlayerId: string;
    partnerPlayerId: string | null;
    seedNumber: number | null;
    groupId: string | null;
    manualTiebreakOrder: number | null;
    finalPlacement: number | null;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const bracketMatches: Array<{
    id: string;
    tournamentCategoryEntryId: string;
    stageType: TournamentMatchStageType;
    roundNumber: number;
    matchOrder: number;
    groupId: string | null;
    player1Id: string | null;
    player2Id: string | null;
    winnerId: string | null;
    bestOfSets: number;
    player1SetsWon: number;
    player2SetsWon: number;
    setScores: SetScoreItem[];
    tableNumber: string | null;
    matchTime: string | null;
    status: TournamentMatchStatus;
    nextMatchId: string | null;
    nextMatchSlot: number | null;
    loserNextMatchId: string | null;
    loserNextMatchSlot: number | null;
    scoreboardSessionId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const results: Array<{
    id: string;
    tournamentCategoryEntryId: string;
    leaguePlayerId: string;
    partnerPlayerId: string | null;
    placement: number;
    pointsAwarded: number;
    isWalkover: boolean;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const scoreboardSessions = new Map<
    string,
    {
      id: string;
      status: "LIVE" | "PAUSED" | "FINISHED";
      match: {
        id: string;
        format: "SINGLES" | "DOUBLES";
        bestOf: number;
        games: Array<{ gameNumber: number; team1Points: number; team2Points: number }>;
      };
    }
  >();

  const hydrateParticipant = (p: (typeof participants)[number]) => {
    const lp = players.find((item) => item.id === p.leaguePlayerId)!;
    const pp = p.partnerPlayerId
      ? players.find((item) => item.id === p.partnerPlayerId) ?? null
      : null;
    return {
      ...p,
      leaguePlayer: { displayName: lp.displayName, clubName: lp.clubName },
      partnerPlayer: pp
        ? { displayName: pp.displayName, clubName: pp.clubName }
        : null
    };
  };

  const hydrateEntryBracket = (e: (typeof entries)[number]) => {
    const t = tournaments.find((st) => st.id === e.tournamentId)!;
    return {
      ...e,
      tournament: { leagueId: t.leagueId },
      groups: groups
        .filter((g) => g.tournamentCategoryEntryId === e.id)
        .sort((a, b) => a.displayOrder - b.displayOrder),
      participants: participants
        .filter((p) => p.tournamentCategoryEntryId === e.id)
        .map(hydrateParticipant),
      matches: bracketMatches
        .filter((m) => m.tournamentCategoryEntryId === e.id)
        .map((m) => {
          const p1 = m.player1Id
            ? participants.find((p) => p.id === m.player1Id)
            : null;
          const p2 = m.player2Id
            ? participants.find((p) => p.id === m.player2Id)
            : null;
          return {
            ...m,
            player1: p1 ? hydrateParticipant(p1) : null,
            player2: p2 ? hydrateParticipant(p2) : null
          };
        })
    };
  };

  const hydrateStage = (t: (typeof tournaments)[number]) => ({
    ...t,
    categoryEntries: entries
      .filter((e) => e.tournamentId === t.id)
      .map((e) => ({
        ...e,
        _count: {
          results: results.filter((r) => r.tournamentCategoryEntryId === e.id)
            .length
        }
      }))
  });

  const hydrateLeague = (l: (typeof leagues)[number]) => ({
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
        categories: categories.filter((c) => c.seasonId === s.id)
      })),
    pointSchemes: schemes.filter((ps) => ps.leagueId === l.id),
    tournaments: tournaments.filter((t) => t.leagueId === l.id).map(hydrateStage),
    _count: {
      players: players.filter((p) => p.leagueId === l.id).length
    }
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const prismaMock: any = {
    tournamentManager: { count: async () => 0 },
    adminAuditLog: { create: async () => ({}) },
    $queryRaw: async () => [],
    $transaction: async <T>(fn: (tx: typeof prismaMock) => Promise<T>) =>
      fn(prismaMock),
    user: {
      findUnique: async ({ where }: { where: { id?: string; clerkUserId?: string } }) => {
        for (const u of users.values()) {
          if (where.id && u.id === where.id) return u;
          if (where.clerkUserId && u.clerkUserId === where.clerkUserId) return u;
        }
        return null;
      }
    },
    wallet: {
      findUnique: async ({ where }: { where: { userId?: string; id?: string } }) => {
        for (const w of wallets.values()) {
          if (where.userId && w.userId === where.userId) return w;
          if (where.id && w.id === where.id) return w;
        }
        return null;
      },
      upsert: async ({
        where,
        create
      }: {
        where: { userId: string };
        create: { userId: string };
      }) => {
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
      update: async ({ where, data }: { where: { id: string }; data: { currentBalance: number } }) => {
        for (const w of wallets.values()) {
          if (w.id === where.id) {
            w.currentBalance = data.currentBalance;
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
        const item = { id: nextId("le"), ...data, createdAt: new Date() };
        ledgerEntries.push(item);
        return item;
      }
    },
    league: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const league = {
          id: nextId("league"),
          slug: data.slug as string,
          name: data.name as string,
          description: (data.description as string | null) ?? null,
          logoUrl: null,
          ownerId: data.ownerId as string,
          visibility: data.visibility as LeagueVisibility,
          monthlyCoinCost: 200,
          billingStatus: "ACTIVE" as const,
          lastBilledAt: now,
          billingExpiresAt: now,
          billingCycleKey: null,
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
        const psCreate = (data.pointSchemes as { create: { name: string; isDefault: boolean; rules: PointSchemeRules } }).create;
        schemes.push({
          id: nextId("ps"),
          leagueId: league.id,
          name: psCreate.name,
          isDefault: psCreate.isDefault,
          rules: psCreate.rules,
          createdAt: now,
          updatedAt: now
        });
        return hydrateLeague(league);
      },
      findFirst: async ({ where }: { where: { OR?: Array<{ slug?: string; id?: string }> } }) => {
        const found = leagues.find((l) =>
          where.OR?.some((c) => (c.slug && l.slug === c.slug) || (c.id && l.id === c.id))
        );
        return found ? hydrateLeague(found) : null;
      }
    },
    leagueSeason: {
      findFirst: async ({ where }: { where: { id: string; leagueId: string } }) => {
        const s = seasons.find((item) => item.id === where.id && item.leagueId === where.leagueId);
        return s ? { ...s, categories: categories.filter((c) => c.seasonId === s.id) } : null;
      }
    },
    leagueCategory: {
      create: async ({ data }: { data: Omit<(typeof categories)[number], "id" | "createdAt" | "updatedAt"> }) => {
        const now = new Date();
        const cat = { id: nextId("cat"), ...data, createdAt: now, updatedAt: now };
        categories.push(cat);
        return cat;
      },
      findFirst: async ({ where }: { where: { id: string } }) =>
        categories.find((c) => c.id === where.id) ?? null
    },
    leaguePlayer: {
      create: async ({ data }: { data: Omit<(typeof players)[number], "id" | "userId" | "linkStatus" | "createdAt" | "updatedAt"> }) => {
        const now = new Date();
        const p = {
          id: nextId("lp"),
          ...data,
          userId: null,
          linkStatus: "UNLINKED" as const,
          createdAt: now,
          updatedAt: now
        };
        players.push(p);
        return { ...p, user: null, invites: [] };
      },
      findMany: async ({ where }: { where: { leagueId: string; id?: { in: string[] } } }) =>
        players.filter(
          (p) =>
            p.leagueId === where.leagueId &&
            (!where.id?.in || where.id.in.includes(p.id))
        ).map((p) => ({ ...p, user: null, invites: [] }))
    },
    tournament: {
      create: async ({ data }: { data: Omit<(typeof tournaments)[number], "id" | "createdAt" | "updatedAt"> }) => {
        const now = new Date();
        const st = { id: nextId("stage"), ...data, createdAt: now, updatedAt: now };
        tournaments.push(st);
        return hydrateStage(st);
      },
      findFirst: async ({ where }: { where: { id: string; leagueId: string } }) => {
        const t = tournaments.find((item) => item.id === where.id && item.leagueId === where.leagueId);
        return t ? hydrateStage(t) : null;
      },
      findMany: async ({ where }: { where: { leagueId: string; seasonId: string } }) =>
        tournaments
          .filter((t) => t.leagueId === where.leagueId && t.seasonId === where.seasonId)
          .map(hydrateStage),
      update: async ({ where, data }: { where: { id: string }; data: Partial<(typeof tournaments)[number]> }) => {
        const t = tournaments.find((item) => item.id === where.id)!;
        Object.assign(t, data, { updatedAt: new Date() });
        return hydrateStage(t);
      }
    },
    tournamentCategoryEntry: {
      findFirst: async ({ where }: { where: { tournamentId: string; categoryId: string } }) => {
        const found = entries.find(
          (e) => e.tournamentId === where.tournamentId && e.categoryId === where.categoryId
        );
        return found ? hydrateEntryBracket(found) : null;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const entry = {
          id: nextId("tce"),
          tournamentId: data.tournamentId as string,
          categoryId: data.categoryId as string,
          status: (data.status as TournamentCategoryEntryStatus) ?? "ACTIVE",
          pointSchemeSnapshot: data.pointSchemeSnapshot as PointSchemeRules,
          format: null,
          seedingMode: "SEEDED_SNAKE" as const,
          hasThirdPlaceMatch: false,
          playersPerGroup: null,
          advancingPerGroup: null,
          stageSetRules: null,
          engineStatus: "SETUP" as const,
          publishedAt: null,
          createdAt: now,
          updatedAt: now
        };
        entries.push(entry);
        return hydrateEntryBracket(entry);
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const entry = entries.find((e) => e.id === where.id)!;
        Object.assign(entry, data, { updatedAt: new Date() });
        return hydrateEntryBracket(entry);
      },
      findMany: async ({ where }: { where: { categoryId: string; tournamentId: { in: string[] } } }) =>
        entries
          .filter((e) => e.categoryId === where.categoryId && where.tournamentId.in.includes(e.tournamentId))
          .map((e) => {
            const st = tournaments.find((t) => t.id === e.tournamentId)!;
            return {
              ...e,
              tournament: { stageNumber: st.stageNumber, name: st.name, startsAt: st.startsAt, status: st.status },
              results: results
                .filter((r) => r.tournamentCategoryEntryId === e.id)
                .map((r) => {
                  const p1 = players.find((p) => p.id === r.leaguePlayerId)!;
                  const p2 = r.partnerPlayerId ? players.find((p) => p.id === r.partnerPlayerId) ?? null : null;
                  return {
                    ...r,
                    leaguePlayer: { displayName: p1.displayName, clubName: p1.clubName },
                    partnerPlayer: p2 ? { displayName: p2.displayName, clubName: p2.clubName } : null
                  };
                })
            };
          })
    },
    tournamentGroup: {
      create: async ({ data }: { data: { tournamentCategoryEntryId: string; name: string; displayOrder: number } }) => {
        const now = new Date();
        const grp = { id: nextId("grp"), ...data, createdAt: now, updatedAt: now };
        groups.push(grp);
        return grp;
      },
      deleteMany: async ({ where }: { where: { tournamentCategoryEntryId: string } }) => {
        for (let i = groups.length - 1; i >= 0; i -= 1) {
          if (groups[i]!.tournamentCategoryEntryId === where.tournamentCategoryEntryId) groups.splice(i, 1);
        }
      }
    },
    tournamentParticipant: {
      createMany: async ({ data }: { data: Array<{ tournamentCategoryEntryId: string; leaguePlayerId: string; partnerPlayerId: string | null; seedNumber: number | null }> }) => {
        const now = new Date();
        for (const row of data) {
          participants.push({
            id: nextId("tp"),
            tournamentCategoryEntryId: row.tournamentCategoryEntryId,
            leaguePlayerId: row.leaguePlayerId,
            partnerPlayerId: row.partnerPlayerId,
            seedNumber: row.seedNumber,
            groupId: null,
            manualTiebreakOrder: null,
            finalPlacement: null,
            createdAt: now,
            updatedAt: now
          });
        }
      },
      updateMany: async ({
        where,
        data
      }: {
        where: { id?: string | { in: string[] }; tournamentCategoryEntryId?: string; groupId?: string };
        data: Partial<(typeof participants)[number]>;
      }) => {
        for (const p of participants) {
          if (where.tournamentCategoryEntryId && p.tournamentCategoryEntryId !== where.tournamentCategoryEntryId) continue;
          if (where.groupId && p.groupId !== where.groupId) continue;
          if (typeof where.id === "string" && p.id !== where.id) continue;
          if (typeof where.id === "object" && where.id?.in && !where.id.in.includes(p.id)) continue;
          Object.assign(p, data, { updatedAt: new Date() });
        }
      },
      deleteMany: async ({ where }: { where: { tournamentCategoryEntryId: string } }) => {
        for (let i = participants.length - 1; i >= 0; i -= 1) {
          if (participants[i]!.tournamentCategoryEntryId === where.tournamentCategoryEntryId) participants.splice(i, 1);
        }
      }
    },
    tournamentMatch: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const m = {
          id: nextId("tm"),
          tournamentCategoryEntryId: data.tournamentCategoryEntryId as string,
          stageType: data.stageType as TournamentMatchStageType,
          roundNumber: data.roundNumber as number,
          matchOrder: data.matchOrder as number,
          groupId: (data.groupId as string | null) ?? null,
          player1Id: (data.player1Id as string | null) ?? null,
          player2Id: (data.player2Id as string | null) ?? null,
          winnerId: (data.winnerId as string | null) ?? null,
          bestOfSets: (data.bestOfSets as number) ?? 5,
          player1SetsWon: (data.player1SetsWon as number) ?? 0,
          player2SetsWon: (data.player2SetsWon as number) ?? 0,
          setScores: (data.setScores as SetScoreItem[]) ?? [],
          tableNumber: (data.tableNumber as string | null) ?? null,
          matchTime: (data.matchTime as string | null) ?? null,
          status: (data.status as TournamentMatchStatus) ?? "PENDING",
          nextMatchId: (data.nextMatchId as string | null) ?? null,
          nextMatchSlot: (data.nextMatchSlot as number | null) ?? null,
          loserNextMatchId: (data.loserNextMatchId as string | null) ?? null,
          loserNextMatchSlot: (data.loserNextMatchSlot as number | null) ?? null,
          scoreboardSessionId: null,
          createdAt: now,
          updatedAt: now
        };
        bracketMatches.push(m);
        return m;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<(typeof bracketMatches)[number]> }) => {
        const m = bracketMatches.find((item) => item.id === where.id)!;
        Object.assign(m, data, { updatedAt: new Date() });
        return m;
      },
      updateMany: async ({
        where,
        data
      }: {
        where: { id?: string | { in: string[] }; tournamentCategoryEntryId?: string };
        data: Partial<(typeof bracketMatches)[number]>;
      }) => {
        for (const m of bracketMatches) {
          if (where.tournamentCategoryEntryId && m.tournamentCategoryEntryId !== where.tournamentCategoryEntryId) continue;
          if (typeof where.id === "string" && m.id !== where.id) continue;
          if (typeof where.id === "object" && where.id?.in && !where.id.in.includes(m.id)) continue;
          Object.assign(m, data, { updatedAt: new Date() });
        }
      },
      deleteMany: async ({ where }: { where: { tournamentCategoryEntryId: string; stageType?: { in: TournamentMatchStageType[] } } }) => {
        for (let i = bracketMatches.length - 1; i >= 0; i -= 1) {
          const item = bracketMatches[i]!;
          if (item.tournamentCategoryEntryId !== where.tournamentCategoryEntryId) continue;
          if (where.stageType?.in && !where.stageType.in.includes(item.stageType)) continue;
          bracketMatches.splice(i, 1);
        }
      }
    },
    tournamentResult: {
      deleteMany: async ({ where }: { where: { tournamentCategoryEntryId: string } }) => {
        for (let i = results.length - 1; i >= 0; i -= 1) {
          if (results[i]!.tournamentCategoryEntryId === where.tournamentCategoryEntryId) results.splice(i, 1);
        }
      },
      createMany: async ({ data }: { data: Array<Omit<(typeof results)[number], "id" | "createdAt" | "updatedAt">> }) => {
        const now = new Date();
        for (const r of data) {
          results.push({ id: nextId("tr"), ...r, createdAt: now, updatedAt: now });
        }
      }
    },
    scoreboardSession: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        scoreboardSessions.get(where.id) ?? null
    }
  };

  return { prismaMock: prismaMock as unknown as PrismaClient, scoreboardSessions };
};

describe("Leagues & Tournaments Part 3 Bracket API routes", () => {
  let app: ReturnType<typeof Fastify>;
  let scoreboardSessions: ReturnType<typeof createInMemoryTournamentsPrisma>["scoreboardSessions"];

  beforeEach(async () => {
    const mock = createInMemoryTournamentsPrisma();
    scoreboardSessions = mock.scoreboardSessions;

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

  it("runs complete GROUPS_AND_KNOCKOUT lifecycle with downstream 409 guard, scoreboard sync, and one-click publish", async () => {
    // 1. Setup league, category, 6 players, and MANAGED_BRACKET stage
    const league = (
      await app.inject({
        method: "POST",
        url: "/api/v1/leagues",
        headers: { authorization: "Bearer token-owner" },
        payload: {
          name: "Copa Part 3",
          slug: "copa-part-3",
          visibility: "PUBLIC",
          initialSeasonName: "2026",
          idempotencyKey: randomUUID()
        }
      })
    ).json();
    const seasonId = league.seasons[0].id;

    const category = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${league.id}/seasons/${seasonId}/categories`,
        headers: { authorization: "Bearer token-owner" },
        payload: {
          code: "ABS",
          name: "Absoluto",
          displayOrder: 1,
          awardsYearEndPrizes: true,
          matchFormat: "SINGLES"
        }
      })
    ).json();

    const playerIds: string[] = [];
    for (let i = 1; i <= 6; i += 1) {
      const p = (
        await app.inject({
          method: "POST",
          url: `/api/v1/leagues/${league.id}/players`,
          headers: { authorization: "Bearer token-owner" },
          payload: { displayName: `Athlete ${i}`, clubName: `Club ${i}` }
        })
      ).json();
      playerIds.push(p.id);
    }

    const stage = (
      await app.inject({
        method: "POST",
        url: `/api/v1/leagues/${league.id}/stages`,
        headers: { authorization: "Bearer token-owner" },
        payload: {
          seasonId,
          stageNumber: 1,
          name: "Etapa Automática",
          startsAt: "2026-08-01T10:00:00.000Z",
          mode: "MANAGED_BRACKET",
          idempotencyKey: randomUUID()
        }
      })
    ).json();

    // Non-manager cannot configure bracket
    const forbiddenRes = await app.inject({
      method: "PUT",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/config`,
      headers: { authorization: "Bearer token-other" },
      payload: {
        format: "GROUPS_AND_KNOCKOUT",
        seedingMode: "SEEDED_SNAKE",
        hasThirdPlaceMatch: true,
        playersPerGroup: 3,
        advancingPerGroup: 2,
        stageSetRules: { defaultBestOf: 5, groupStage: 3, knockout: 5, final: 5, thirdPlace: 3 }
      }
    });
    expect(forbiddenRes.statusCode).toBe(403);

    // 2. Configure GROUPS_AND_KNOCKOUT + Register 6 seeded/unseeded participants
    const cfgRes = await app.inject({
      method: "PUT",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/config`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        format: "GROUPS_AND_KNOCKOUT",
        seedingMode: "SEEDED_SNAKE",
        hasThirdPlaceMatch: true,
        playersPerGroup: 3,
        advancingPerGroup: 2,
        stageSetRules: { defaultBestOf: 5, groupStage: 3, knockout: 5, final: 5, thirdPlace: 3 }
      }
    });
    expect(cfgRes.statusCode).toBe(200);

    const partRes = await app.inject({
      method: "PUT",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/participants`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        participants: playerIds.map((id, idx) => ({
          leaguePlayerId: id,
          seedNumber: idx < 4 ? idx + 1 : null
        }))
      }
    });
    expect(partRes.statusCode).toBe(200);
    expect(partRes.json().participants).toHaveLength(6);

    // 3. Generate Groups & complete all 6 group matches
    const genRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/generate`,
      headers: { authorization: "Bearer token-owner" },
      payload: { randomSeed: 12 }
    });
    expect(genRes.statusCode).toBe(200);
    let bracket = genRes.json();
    expect(bracket.groups).toHaveLength(2);
    expect(bracket.isKnockoutProjected).toBe(true);
    expect(bracket.knockoutMatches).toHaveLength(3);
    expect(bracket.thirdPlaceMatch).toBeTruthy();
    expect(bracket.readyToPublish).toBe(false);
    const projectedSf1 = bracket.knockoutMatches.find(
      (m: { roundNumber: number; matchOrder: number }) =>
        m.roundNumber === 1 && m.matchOrder === 1
    );
    expect(projectedSf1.player1Id).toBeNull();
    expect(projectedSf1.player2Id).toBeNull();
    expect(projectedSf1.player1Source?.type).toBe("GROUP_RANK");
    expect(projectedSf1.player2Source?.type).toBe("GROUP_RANK");

    const groupMatches = bracket.groups.flatMap((g: { matches: Array<{ id: string }> }) => g.matches);
    expect(groupMatches).toHaveLength(6);

    // Regenerate groups succeeds before any match is scored
    const regenBeforeRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/generate`,
      headers: { authorization: "Bearer token-owner" },
      payload: { randomSeed: 13, onlyIfNoGamesRecorded: true }
    });
    expect(regenBeforeRes.statusCode).toBe(200);
    bracket = regenBeforeRes.json();

    const refreshedGroupMatches = bracket.groups.flatMap(
      (g: { matches: Array<{ id: string }> }) => g.matches
    );
    expect(refreshedGroupMatches).toHaveLength(6);

    // Schedule tableNumber and matchTime on first group match while still PENDING
    const schedRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${refreshedGroupMatches[0]!.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "PENDING", tableNumber: "3", matchTime: "14:30" }
    });
    expect(schedRes.statusCode).toBe(200);
    const schedBracket = schedRes.json();
    const schedMatch = schedBracket.groups
      .flatMap((g: { matches: Array<{ id: string; tableNumber: string | null; matchTime: string | null }> }) => g.matches)
      .find((m: { id: string }) => m.id === refreshedGroupMatches[0]!.id);
    expect(schedMatch?.tableNumber).toBe("3");
    expect(schedMatch?.matchTime).toBe("14:30");

    for (const gm of refreshedGroupMatches) {
      const mRes = await app.inject({
        method: "PATCH",
        url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${gm.id}`,
        headers: { authorization: "Bearer token-owner" },
        payload: {
          status: "COMPLETED",
          setScores: [
            { p1: 11, p2: 6 },
            { p1: 11, p2: 7 }
          ]
        }
      });
      expect(mRes.statusCode).toBe(200);
      bracket = mRes.json();
    }
    expect(bracket.allGroupMatchesCompleted).toBe(true);

    // Regenerate groups is blocked once a game has been recorded
    const regenAfterRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/generate`,
      headers: { authorization: "Bearer token-owner" },
      payload: { onlyIfNoGamesRecorded: true }
    });
    expect(regenAfterRes.statusCode).toBe(400);

    // 4. Advance to crossover knockout -> 2 SF + 1 Final + 1 Third Place
    const advRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/advance-knockout`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(advRes.statusCode).toBe(200);
    bracket = advRes.json();
    expect(bracket.isKnockoutProjected).toBe(false);
    expect(bracket.knockoutMatches).toHaveLength(3);
    expect(bracket.thirdPlaceMatch).toBeTruthy();

    const sf1 = bracket.knockoutMatches.find(
      (m: { roundNumber: number; matchOrder: number }) =>
        m.roundNumber === 1 && m.matchOrder === 1
    );
    expect(sf1.player1Id).toBeTruthy();
    expect(sf1.player1Source?.type).toBe("GROUP_RANK");
    const sf2 = bracket.knockoutMatches.find(
      (m: { roundNumber: number; matchOrder: number }) =>
        m.roundNumber === 1 && m.matchOrder === 2
    );

    // Score SF1 (player1 wins 3-0) and SF2 via scoreboard sync!
    await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${sf1.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "COMPLETED", player1SetsWon: 3, player2SetsWon: 0 }
    });

    const sbSessionId = "sb_e2e_match_1";
    await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${sf2.id}/scoreboard`,
      headers: { authorization: "Bearer token-owner" },
      payload: { scoreboardSessionId: sbSessionId }
    });
    scoreboardSessions.set(sbSessionId, {
      id: sbSessionId,
      status: "FINISHED",
      match: {
        id: "m_sb_1",
        format: "SINGLES",
        bestOf: 5,
        games: [
          { gameNumber: 1, team1Points: 11, team2Points: 4 },
          { gameNumber: 2, team1Points: 11, team2Points: 6 },
          { gameNumber: 3, team1Points: 11, team2Points: 8 }
        ]
      }
    });

    const syncRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${sf2.id}/sync-scoreboard`,
      headers: { authorization: "Bearer token-owner" },
      payload: {}
    });
    expect(syncRes.statusCode).toBe(200);
    bracket = syncRes.json();

    const finalMatch = bracket.knockoutMatches.find(
      (m: { roundNumber: number }) => m.roundNumber === 2
    );
    expect(finalMatch.player1Id).toBe(sf1.player1Id);
    expect(finalMatch.player2Id).toBe(sf2.player1Id);

    // Complete Final + Third Place
    await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${finalMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "COMPLETED", player1SetsWon: 3, player2SetsWon: 1 }
    });
    const thirdRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${bracket.thirdPlaceMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "COMPLETED", player1SetsWon: 2, player2SetsWon: 0 }
    });
    expect(thirdRes.json().readyToPublish).toBe(true);

    // 5. Downstream correction guard: editing SF1 winner returns 409 unless resetDownstream=true
    const guardRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${sf1.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "COMPLETED", player1SetsWon: 0, player2SetsWon: 3 }
    });
    expect(guardRes.statusCode).toBe(409);
    expect(guardRes.json().error.code).toBe("BRACKET_DOWNSTREAM_MATCH_STARTED");

    const resetRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${sf1.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "COMPLETED",
        player1SetsWon: 0,
        player2SetsWon: 3,
        resetDownstream: true
      }
    });
    expect(resetRes.statusCode).toBe(200);
    const updatedAfterReset = resetRes.json();
    const resetFinal = updatedAfterReset.knockoutMatches.find(
      (m: { roundNumber: number }) => m.roundNumber === 2
    );
    expect(resetFinal.status).toBe("PENDING");
    expect(resetFinal.player1Id).toBe(sf1.player2Id);
    expect(resetFinal.player2Id).toBe(sf2.player1Id);

    // Re-complete Final & Third Place, then One-Click Publish!
    await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${finalMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "COMPLETED", player1SetsWon: 3, player2SetsWon: 2 }
    });
    await app.inject({
      method: "PATCH",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/matches/${updatedAfterReset.thirdPlaceMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "COMPLETED", player1SetsWon: 2, player2SetsWon: 1 }
    });

    const pubRes = await app.inject({
      method: "POST",
      url: `/api/v1/leagues/${league.id}/stages/${stage.id}/categories/${category.id}/bracket/publish`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(pubRes.statusCode).toBe(200);
    expect(pubRes.json().config.publishedAt).toBeTruthy();

    // Public standings now reflect all 6 placements!
    const standingsRes = await app.inject({
      method: "GET",
      url: `/api/v1/leagues/copa-part-3/standings?seasonId=${seasonId}&categoryId=${category.id}`
    });
    expect(standingsRes.statusCode).toBe(200);
    expect(standingsRes.json().rows).toHaveLength(6);
    expect(standingsRes.json().rows[0].totalPoints).toBe(150);
  });
});
