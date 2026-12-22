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
import type {
  SetScoreItem,
  StageSetRules,
  TournamentEngineStatus,
  TournamentFormat,
  TournamentMatchStageType,
  TournamentMatchStatus,
  TournamentSeedingMode
} from "../leagues/leagues.tournaments.types.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  type LeagueMatchFormat,
  type LeaguePlayerLinkStatus,
  type LeagueVisibility,
  type PointSchemeRules,
  type TournamentCategoryEntryStatus,
  type TournamentMode,
  type TournamentStatus
} from "../leagues/leagues.types.js";
import { registerTournamentsRoutes } from "./tournaments.routes.js";

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const createInMemoryStandalonePrisma = () => {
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
        username: "rafael_owner",
        autoImportTournamentResults: true
      }
    ],
    [
      "user_other",
      {
        id: "user_other",
        clerkUserId: "clerk_other",
        email: "other@example.com",
        role: "USER" as const,
        firstName: "Lucas",
        lastName: "Sato",
        fullName: "Lucas Sato",
        avatarUrl: null,
        username: "lucas_other",
        autoImportTournamentResults: false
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
      id: "le_init_owner",
      walletId: "wallet_owner",
      type: "CREDIT",
      amount: 1000,
      referenceType: "SEED",
      referenceId: "init_owner",
      description: "Initial balance",
      createdAt: new Date()
    },
    {
      id: "le_init_other",
      walletId: "wallet_other",
      type: "CREDIT",
      amount: 50,
      referenceType: "SEED",
      referenceId: "init_other",
      description: "Initial balance",
      createdAt: new Date()
    }
  ];

  type StoredTournament = {
    id: string;
    leagueId: string | null;
    seasonId: string | null;
    createdById: string;
    name: string;
    description: string | null;
    location: string | null;
    startsAt: Date;
    status: TournamentStatus;
    mode: TournamentMode;
    visibility: LeagueVisibility;
    createdAt: Date;
    updatedAt: Date;
  };

  type StoredEntry = {
    id: string;
    tournamentId: string;
    categoryId: string | null;
    customCategoryName: string | null;
    customCategoryCode: string | null;
    matchFormat: LeagueMatchFormat;
    displayOrder: number;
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
  };

  type StoredGroup = {
    id: string;
    tournamentCategoryEntryId: string;
    name: string;
    displayOrder: number;
  };

  type StoredParticipant = {
    id: string;
    tournamentCategoryEntryId: string;
    leaguePlayerId: string | null;
    partnerPlayerId: string | null;
    guestDisplayName: string | null;
    guestClubName: string | null;
    userId: string | null;
    linkStatus: LeaguePlayerLinkStatus;
    showOnProfile: boolean;
    partnerGuestDisplayName: string | null;
    partnerGuestClubName: string | null;
    partnerUserId: string | null;
    partnerLinkStatus: LeaguePlayerLinkStatus;
    partnerShowOnProfile: boolean;
    seedNumber: number | null;
    groupId: string | null;
    manualTiebreakOrder: number | null;
    finalPlacement: number | null;
  };

  type StoredMatch = {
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
    setScores: SetScoreItem[] | null;
    tableNumber: string | null;
    matchTime: string | null;
    status: TournamentMatchStatus;
    nextMatchId: string | null;
    nextMatchSlot: number | null;
    loserNextMatchId: string | null;
    loserNextMatchSlot: number | null;
    scoreboardSessionId: string | null;
  };

  const tournaments: StoredTournament[] = [];
  const entries: StoredEntry[] = [];
  const groups: StoredGroup[] = [];
  const participants: StoredParticipant[] = [];
  const matches: StoredMatch[] = [];

  const finishedScoreboardSessions = new Map<
    string,
    {
      id: string;
      status: string;
      match: {
        id: string;
        format: "SINGLES" | "DOUBLES";
        bestOf: number;
        games: Array<{ gameNumber: number; team1Points: number; team2Points: number }>;
      };
    }
  >();

  const hydrateCategorySummary = (e: StoredEntry) => ({
    ...e,
    category: null,
    _count: {
      participants: participants.filter((p) => p.tournamentCategoryEntryId === e.id)
        .length
    }
  });

  const hydrateTournament = (t: StoredTournament) => ({
    ...t,
    _count: {
      categoryEntries: entries.filter((e) => e.tournamentId === t.id).length
    },
    categoryEntries: entries
      .filter((e) => e.tournamentId === t.id)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map(hydrateCategorySummary)
  });

  const hydrateEntry = (e: StoredEntry) => ({
    ...e,
    category: null,
    groups: groups
      .filter((g) => g.tournamentCategoryEntryId === e.id)
      .sort((a, b) => a.displayOrder - b.displayOrder),
    participants: participants
      .filter((p) => p.tournamentCategoryEntryId === e.id)
      .map((p) => {
        const u = p.userId ? users.get(p.userId) ?? null : null;
        const pu = p.partnerUserId ? users.get(p.partnerUserId) ?? null : null;
        return {
          ...p,
          leaguePlayer: null,
          partnerPlayer: null,
          user: u ? { profile: { username: u.username } } : null,
          partnerUser: pu ? { profile: { username: pu.username } } : null
        };
      }),
    matches: matches
      .filter((m) => m.tournamentCategoryEntryId === e.id)
      .sort((a, b) => a.roundNumber - b.roundNumber || a.matchOrder - b.matchOrder)
      .map((m) => {
        const p1 = m.player1Id
          ? participants.find((p) => p.id === m.player1Id) ?? null
          : null;
        const p2 = m.player2Id
          ? participants.find((p) => p.id === m.player2Id) ?? null
          : null;
        return {
          ...m,
          player1: p1
            ? {
                ...p1,
                leaguePlayer: null,
                partnerPlayer: null
              }
            : null,
          player2: p2
            ? {
                ...p2,
                leaguePlayer: null,
                partnerPlayer: null
              }
            : null
        };
      })
  });

  const dbModels = {
    user: {
      findUnique: async ({
        where
      }: {
        where: { clerkUserId?: string; id?: string };
      }) => {
        for (const u of users.values()) {
          if (where.clerkUserId && u.clerkUserId === where.clerkUserId) return u;
          if (where.id && u.id === where.id) return u;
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
        for (const u of users.values()) {
          if (
            (where.username && u.username === where.username) ||
            (where.userId && u.id === where.userId)
          ) {
            return {
              id: `prof_${u.id}`,
              userId: u.id,
              username: u.username,
              city: "São Paulo",
              state: "SP",
              country: "BR",
              instagramUrl: null,
              description: null,
              preferredLocale: "en",
              status: "ACTIVE",
              visibility: "PUBLIC",
              gripStyle: null,
              dominantHand: null,
              playStyle: null,
              category: null,
              hasNoRating: true,
              autoImportTournamentResults: u.autoImportTournamentResults,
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
          }
        }
        return null;
      },
      findFirst: async ({
        where
      }: {
        where: { username?: string };
      }) => {
        for (const u of users.values()) {
          if (where.username && u.username === where.username) {
            return {
              id: `prof_${u.id}`,
              userId: u.id,
              username: u.username,
              city: "São Paulo",
              state: "SP",
              country: "BR",
              instagramUrl: null,
              description: null,
              preferredLocale: "en",
              status: "ACTIVE",
              visibility: "PUBLIC",
              gripStyle: null,
              dominantHand: null,
              playStyle: null,
              category: null,
              hasNoRating: true,
              autoImportTournamentResults: u.autoImportTournamentResults,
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
          }
        }
        return null;
      }
    },
    notification: {
      upsert: async ({ create }: { create: Record<string, unknown> }) => ({
        id: nextId("notif"),
        userId: String(create.userId ?? ""),
        actorUserId: (create.actorUserId as string | null) ?? null,
        actor: null,
        type: String(create.type ?? "TOURNAMENT_PLAYER_INVITE"),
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
        id: nextId("notif"),
        userId: String(data.userId ?? ""),
        actorUserId: (data.actorUserId as string | null) ?? null,
        actor: null,
        type: String(data.type ?? "TOURNAMENT_PLAYER_INVITE"),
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
      create: async ({
        data
      }: {
        data: Omit<(typeof ledgerEntries)[number], "id" | "createdAt">;
      }) => {
        const entry = { id: nextId("le"), ...data, createdAt: new Date() };
        ledgerEntries.push(entry);
        return entry;
      },
      findMany: async ({ where }: { where: { walletId: string } }) =>
        ledgerEntries.filter((e) => e.walletId === where.walletId),
      count: async ({ where }: { where: { walletId: string } }) =>
        ledgerEntries.filter((e) => e.walletId === where.walletId).length
    },
    scoreboardSession: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        finishedScoreboardSessions.get(where.id) ?? null
    },
    tournamentManager: { count: async () => 0 },
    adminAuditLog: { create: async () => ({}) },
    tournament: {
      findMany: async ({
        where
      }: {
        where: {
          leagueId: null;
          visibility?: LeagueVisibility;
          createdById?: string;
          status?: TournamentStatus | { not?: TournamentStatus; notIn?: TournamentStatus[] };
        };
      }) =>
        tournaments
          .filter((t) => {
            if (where.visibility && t.visibility !== where.visibility) return false;
            if (where.createdById && t.createdById !== where.createdById)
              return false;
            if (where.status) {
              if (typeof where.status === "string") {
                if (t.status !== where.status) return false;
              } else if (where.status.not && t.status === where.status.not) {
                return false;
              } else if (
                where.status.notIn &&
                where.status.notIn.includes(t.status)
              ) {
                return false;
              }
            }
            return true;
          })
          .map(hydrateTournament),
      count: async ({
        where
      }: {
        where: {
          visibility?: LeagueVisibility;
          status?: TournamentStatus | { not?: TournamentStatus; notIn?: TournamentStatus[] };
        };
      }) =>
        tournaments.filter((t) => {
          if (where.visibility && t.visibility !== where.visibility) return false;
          if (where.status) {
            if (typeof where.status === "string") {
              if (t.status !== where.status) return false;
            } else if (where.status.not && t.status === where.status.not) {
              return false;
            } else if (
              where.status.notIn &&
              where.status.notIn.includes(t.status)
            ) {
              return false;
            }
          }
          return true;
        }).length,
      findFirst: async ({ where }: { where: { id: string } }) => {
        const found = tournaments.find((t) => t.id === where.id);
        return found ? hydrateTournament(found) : null;
      },
      create: async ({
        data
      }: {
        data: Omit<StoredTournament, "id" | "createdAt" | "updatedAt"> & {
          categoryEntries?: {
            create: {
              customCategoryName: string;
              customCategoryCode: string;
              matchFormat: LeagueMatchFormat;
              displayOrder: number;
              status: TournamentCategoryEntryStatus;
              pointSchemeSnapshot: PointSchemeRules;
            };
          };
        };
      }) => {
        const now = new Date();
        const t: StoredTournament = {
          id: nextId("tourn"),
          leagueId: null,
          seasonId: null,
          createdById: data.createdById,
          name: data.name,
          description: data.description ?? null,
          location: data.location ?? null,
          startsAt: data.startsAt,
          status: data.status,
          mode: data.mode,
          visibility: data.visibility,
          createdAt: now,
          updatedAt: now
        };
        tournaments.push(t);
        if (data.categoryEntries?.create) {
          const ce = data.categoryEntries.create;
          entries.push({
            id: nextId("entry"),
            tournamentId: t.id,
            categoryId: null,
            customCategoryName: ce.customCategoryName,
            customCategoryCode: ce.customCategoryCode,
            matchFormat: ce.matchFormat,
            displayOrder: ce.displayOrder,
            status: ce.status,
            pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
            format: null,
            seedingMode: "SEEDED_SNAKE",
            hasThirdPlaceMatch: false,
            playersPerGroup: null,
            advancingPerGroup: null,
            stageSetRules: null,
            engineStatus: "SETUP",
            publishedAt: null,
            createdAt: now,
            updatedAt: now
          });
        }
        return hydrateTournament(t);
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: Partial<StoredTournament>;
      }) => {
        const t = tournaments.find((item) => item.id === where.id)!;
        Object.assign(t, data, { updatedAt: new Date() });
        return hydrateTournament(t);
      },
      updateMany: async ({
        where,
        data
      }: {
        where: { id: string; status?: TournamentStatus };
        data: Partial<StoredTournament>;
      }) => {
        const t = tournaments.find(
          (item) =>
            item.id === where.id && (!where.status || item.status === where.status)
        );
        if (!t) return { count: 0 };
        Object.assign(t, data, { updatedAt: new Date() });
        return { count: 1 };
      },
      deleteMany: async ({ where }: { where: { id: string } }) => {
        const idx = tournaments.findIndex((item) => item.id === where.id);
        if (idx < 0) return { count: 0 };
        tournaments.splice(idx, 1);
        return { count: 1 };
      }
    },
    tournamentCategoryEntry: {
      findFirst: async ({
        where
      }: {
        where: { id: string; tournamentId: string };
      }) => {
        const e = entries.find(
          (item) => item.id === where.id && item.tournamentId === where.tournamentId
        );
        return e ? hydrateEntry(e) : null;
      },
      create: async ({
        data
      }: {
        data: {
          tournamentId: string;
          customCategoryName: string;
          customCategoryCode: string;
          matchFormat: LeagueMatchFormat;
          displayOrder: number;
          status: TournamentCategoryEntryStatus;
          pointSchemeSnapshot: PointSchemeRules;
        };
      }) => {
        const now = new Date();
        const e: StoredEntry = {
          id: nextId("entry"),
          tournamentId: data.tournamentId,
          categoryId: null,
          customCategoryName: data.customCategoryName,
          customCategoryCode: data.customCategoryCode,
          matchFormat: data.matchFormat,
          displayOrder: data.displayOrder,
          status: data.status,
          pointSchemeSnapshot: data.pointSchemeSnapshot,
          format: null,
          seedingMode: "SEEDED_SNAKE",
          hasThirdPlaceMatch: false,
          playersPerGroup: null,
          advancingPerGroup: null,
          stageSetRules: null,
          engineStatus: "SETUP",
          publishedAt: null,
          createdAt: now,
          updatedAt: now
        };
        entries.push(e);
        return hydrateCategorySummary(e);
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: Partial<StoredEntry>;
      }) => {
        const e = entries.find((item) => item.id === where.id)!;
        Object.assign(e, data, { updatedAt: new Date() });
        return hydrateCategorySummary(e);
      },
      deleteMany: async ({
        where
      }: {
        where: { id: string; tournamentId: string };
      }) => {
        const idx = entries.findIndex(
          (e) => e.id === where.id && e.tournamentId === where.tournamentId
        );
        if (idx < 0) return { count: 0 };
        entries.splice(idx, 1);
        return { count: 1 };
      },
      count: async ({
        where
      }: {
        where: { tournamentId: string; publishedAt: null };
      }) =>
        entries.filter(
          (e) =>
            e.tournamentId === where.tournamentId && e.publishedAt === null
        ).length
    },
    tournamentGroup: {
      deleteMany: async ({
        where
      }: {
        where: { tournamentCategoryEntryId: string };
      }) => {
        for (let i = groups.length - 1; i >= 0; i -= 1) {
          if (groups[i]!.tournamentCategoryEntryId === where.tournamentCategoryEntryId) {
            groups.splice(i, 1);
          }
        }
      },
      create: async ({ data }: { data: Omit<StoredGroup, "id"> }) => {
        const g: StoredGroup = { id: nextId("tg"), ...data };
        groups.push(g);
        return g;
      }
    },
    tournamentParticipant: {
      deleteMany: async ({
        where
      }: {
        where: { tournamentCategoryEntryId: string };
      }) => {
        for (let i = participants.length - 1; i >= 0; i -= 1) {
          if (
            participants[i]!.tournamentCategoryEntryId ===
            where.tournamentCategoryEntryId
          ) {
            participants.splice(i, 1);
          }
        }
      },
      create: async ({
        data
      }: {
        data: {
          tournamentCategoryEntryId: string;
          leaguePlayerId?: string | null;
          guestDisplayName: string;
          guestClubName?: string | null;
          userId?: string | null;
          linkStatus?: LeaguePlayerLinkStatus;
          partnerGuestDisplayName?: string | null;
          partnerGuestClubName?: string | null;
          partnerUserId?: string | null;
          partnerLinkStatus?: LeaguePlayerLinkStatus;
          seedNumber?: number | null;
        };
      }) => {
        const created: StoredParticipant = {
          id: nextId("tp"),
          tournamentCategoryEntryId: data.tournamentCategoryEntryId,
          leaguePlayerId: null,
          partnerPlayerId: null,
          guestDisplayName: data.guestDisplayName,
          guestClubName: data.guestClubName ?? null,
          userId: data.userId ?? null,
          linkStatus: data.linkStatus ?? "UNLINKED",
          showOnProfile: true,
          partnerGuestDisplayName: data.partnerGuestDisplayName ?? null,
          partnerGuestClubName: data.partnerGuestClubName ?? null,
          partnerUserId: data.partnerUserId ?? null,
          partnerLinkStatus: data.partnerLinkStatus ?? "UNLINKED",
          partnerShowOnProfile: true,
          seedNumber: data.seedNumber ?? null,
          groupId: null,
          manualTiebreakOrder: null,
          finalPlacement: null
        };
        participants.push(created);
        return created;
      },
      findFirst: async ({
        where
      }: {
        where: {
          id?: string;
          OR?: Array<Record<string, unknown>>;
        };
      }) => {
        const found = participants.find((p) => {
          if (where.id && p.id !== where.id) return false;
          if (where.OR) {
            return where.OR.some(
              (clause) =>
                (clause.userId && p.userId === clause.userId) ||
                (clause.partnerUserId && p.partnerUserId === clause.partnerUserId)
            );
          }
          return true;
        });
        return found ?? null;
      },
      findMany: async ({
        where
      }: {
        where: { OR?: Array<Record<string, unknown>> };
      }) =>
        participants
          .filter((p) => {
            if (!where.OR) return true;
            return where.OR.some(
              (clause) =>
                (clause.userId &&
                  p.userId === clause.userId &&
                  (!clause.linkStatus || p.linkStatus === clause.linkStatus)) ||
                (clause.partnerUserId &&
                  p.partnerUserId === clause.partnerUserId &&
                  (!clause.partnerLinkStatus ||
                    p.partnerLinkStatus === clause.partnerLinkStatus))
            );
          })
          .map((p) => {
            const entry = entries.find((e) => e.id === p.tournamentCategoryEntryId)!;
            const tourn = tournaments.find((t) => t.id === entry.tournamentId)!;
            return {
              ...p,
              tournamentCategoryEntry: {
                ...entry,
                tournament: tourn
              }
            };
          }),
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: Partial<StoredParticipant>;
      }) => {
        const p = participants.find((item) => item.id === where.id)!;
        Object.assign(p, data);
        return p;
      },
      createMany: async ({
        data
      }: {
        data: Array<{
          tournamentCategoryEntryId: string;
          leaguePlayerId?: string | null;
          guestDisplayName: string;
          guestClubName?: string | null;
          partnerGuestDisplayName?: string | null;
          partnerGuestClubName?: string | null;
          seedNumber?: number | null;
        }>;
      }) => {
        for (const row of data) {
          participants.push({
            id: nextId("tp"),
            tournamentCategoryEntryId: row.tournamentCategoryEntryId,
            leaguePlayerId: null,
            partnerPlayerId: null,
            guestDisplayName: row.guestDisplayName,
            guestClubName: row.guestClubName ?? null,
            userId: null,
            linkStatus: "UNLINKED",
            showOnProfile: true,
            partnerGuestDisplayName: row.partnerGuestDisplayName ?? null,
            partnerGuestClubName: row.partnerGuestClubName ?? null,
            partnerUserId: null,
            partnerLinkStatus: "UNLINKED",
            partnerShowOnProfile: true,
            seedNumber: row.seedNumber ?? null,
            groupId: null,
            manualTiebreakOrder: null,
            finalPlacement: null
          });
        }
      },
      updateMany: async ({
        where,
        data
      }: {
        where: {
          id?: string | { in: string[] };
          tournamentCategoryEntryId?: string;
        };
        data: Partial<StoredParticipant>;
      }) => {
        for (const p of participants) {
          if (
            where.tournamentCategoryEntryId &&
            p.tournamentCategoryEntryId !== where.tournamentCategoryEntryId
          ) {
            continue;
          }
          if (typeof where.id === "string" && p.id !== where.id) continue;
          if (
            typeof where.id === "object" &&
            where.id !== null &&
            "in" in where.id &&
            !where.id.in.includes(p.id)
          ) {
            continue;
          }
          Object.assign(p, data);
        }
      }
    },
    tournamentMatch: {
      deleteMany: async ({
        where
      }: {
        where: {
          tournamentCategoryEntryId: string;
          stageType?: { in: TournamentMatchStageType[] };
        };
      }) => {
        for (let i = matches.length - 1; i >= 0; i -= 1) {
          const m = matches[i]!;
          if (m.tournamentCategoryEntryId !== where.tournamentCategoryEntryId) {
            continue;
          }
          if (where.stageType?.in && !where.stageType.in.includes(m.stageType)) {
            continue;
          }
          matches.splice(i, 1);
        }
      },
      create: async ({ data }: { data: Omit<StoredMatch, "id"> }) => {
        const m: StoredMatch = {
          id: nextId("tm"),
          ...data,
          groupId: data.groupId ?? null,
          player1Id: data.player1Id ?? null,
          player2Id: data.player2Id ?? null,
          winnerId: data.winnerId ?? null,
          setScores: data.setScores ?? null,
          tableNumber: data.tableNumber ?? null,
          matchTime: data.matchTime ?? null,
          nextMatchId: data.nextMatchId ?? null,
          nextMatchSlot: data.nextMatchSlot ?? null,
          loserNextMatchId: data.loserNextMatchId ?? null,
          loserNextMatchSlot: data.loserNextMatchSlot ?? null,
          scoreboardSessionId: data.scoreboardSessionId ?? null
        };
        matches.push(m);
        return m;
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: Partial<StoredMatch>;
      }) => {
        const m = matches.find((item) => item.id === where.id)!;
        Object.assign(m, data);
        return m;
      },
      updateMany: async ({
        where,
        data
      }: {
        where: { id: string | { in: string[] } };
        data: Partial<StoredMatch>;
      }) => {
        const ids =
          typeof where.id === "string" ? [where.id] : where.id.in;
        for (const m of matches) {
          if (ids.includes(m.id)) {
            Object.assign(m, data);
          }
        }
      }
    }
  };

  const prisma = {
    ...dbModels,
    $queryRaw: async () => [],
    $transaction: async <T>(
      fn: (tx: typeof dbModels & { $queryRaw: () => Promise<unknown[]> }) => Promise<T>
    ): Promise<T> => fn({ ...dbModels, $queryRaw: async () => [] })
  };

  return {
    prisma: prisma as unknown as PrismaClient,
    setFinishedScoreboard: (
      sessionId: string,
      games: Array<{ gameNumber: number; team1Points: number; team2Points: number }>
    ) => {
      finishedScoreboardSessions.set(sessionId, {
        id: sessionId,
        status: "FINISHED",
        match: {
          id: nextId("match"),
          format: "SINGLES",
          bestOf: 5,
          games
        }
      });
    }
  };
};

describe("Standalone Tournaments API routes", () => {
  let app: ReturnType<typeof Fastify>;
  let setFinishedScoreboard: ReturnType<
    typeof createInMemoryStandalonePrisma
  >["setFinishedScoreboard"];

  beforeEach(async () => {
    const db = createInMemoryStandalonePrisma();
    setFinishedScoreboard = db.setFinishedScoreboard;

    app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.decorate("config", testEnv);
    app.decorate("prisma", db.prisma);
    await app.register(authPlugin, {
      verifyAuthToken: async (token: string) => {
        if (token === "token-owner") return { sub: "clerk_owner" };
        if (token === "token-other") return { sub: "clerk_other" };
        throw new Error("Invalid token");
      }
    });
    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(registerWalletRoutes, { prefix: "/api/v1/wallet" });
    await app.register(registerTournamentsRoutes, {
      prefix: "/api/v1/tournaments"
    });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("charges 100 coins, rejects 409 on low balance, enforces auth, and runs full category CRUD + bracket lifecycle", async () => {
    const futureStartsAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    // Low balance (50 coins for user_other) -> 409 INSUFFICIENT_BALANCE
    const lowBalRes = await app.inject({
      method: "POST",
      url: "/api/v1/tournaments",
      headers: { authorization: "Bearer token-other" },
      payload: {
        name: "Blocked Tournament",
        startsAt: futureStartsAt,
        idempotencyKey: randomUUID()
      }
    });
    expect(lowBalRes.statusCode).toBe(409);
    expect(lowBalRes.json().error.code).toBe("INSUFFICIENT_BALANCE");

    // Owner creates standalone tournament -> 100 coins spent (900 left) + default category
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/tournaments",
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Copa Independente SP",
        description: "Torneio aberto sem liga",
        location: "São Paulo, SP",
        startsAt: futureStartsAt,
        visibility: "PUBLIC",
        initialCategoryName: "Absoluto A",
        initialCategoryCode: "ABS_A",
        initialMatchFormat: "SINGLES",
        idempotencyKey: randomUUID()
      }
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();
    expect(created.categories).toHaveLength(1);
    const mainEntryId = created.categories[0].id;

    const balRes = await app.inject({
      method: "GET",
      url: "/api/v1/wallet/balance",
      headers: { authorization: "Bearer token-owner" }
    });
    expect(balRes.json().balance).toBe(850);

    // DRAFT tournaments are excluded from public discovery
    const draftSearchRes = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments?name=Independente"
    });
    expect(draftSearchRes.statusCode).toBe(200);
    expect(draftSearchRes.json().items).toHaveLength(0);

    // Explicitly querying status=DRAFT also hides drafts from public list
    const explicitDraftSearchRes = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments?name=Independente&status=DRAFT"
    });
    expect(explicitDraftSearchRes.statusCode).toBe(200);
    expect(explicitDraftSearchRes.json().items).toHaveLength(0);

    // Once moved to IN_PROGRESS, public discovery lists the tournament
    const publishStatusRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "IN_PROGRESS" }
    });
    expect(publishStatusRes.statusCode).toBe(200);

    const searchRes = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments?name=Independente"
    });
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.json().items).toHaveLength(1);

    // Non-owner cannot edit -> 403
    const forbidRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}`,
      headers: { authorization: "Bearer token-other" },
      payload: { name: "Hijacked" }
    });
    expect(forbidRes.statusCode).toBe(403);

    // Category CRUD: add 2nd category, edit, and delete it
    const cat2Res = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${created.id}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Iniciante B",
        code: "INIC_B",
        matchFormat: "SINGLES",
        displayOrder: 2
      }
    });
    expect(cat2Res.statusCode).toBe(201);
    const cat2 = cat2Res.json();

    const updCat = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${cat2.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { name: "Iniciante C" }
    });
    expect(updCat.statusCode).toBe(200);
    expect(updCat.json().name).toBe("Iniciante C");

    const delCat = await app.inject({
      method: "DELETE",
      url: `/api/v1/tournaments/${created.id}/categories/${cat2.id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delCat.statusCode).toBe(200);

    // Deleting last remaining category is rejected with 400
    const delLastCat = await app.inject({
      method: "DELETE",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delLastCat.statusCode).toBe(400);

    // Configure GROUPS_AND_KNOCKOUT, add 6 ad-hoc guests, generate draw
    const cfgRes = await app.inject({
      method: "PUT",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/config`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        format: "GROUPS_AND_KNOCKOUT",
        seedingMode: "SEEDED_SNAKE",
        hasThirdPlaceMatch: true,
        playersPerGroup: 3,
        advancingPerGroup: 2,
        stageSetRules: {
          defaultBestOf: 5,
          groupStage: 3,
          knockout: 5,
          final: 5,
          thirdPlace: 3
        }
      }
    });
    expect(cfgRes.statusCode).toBe(200);

    const partRes = await app.inject({
      method: "PUT",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/participants`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        participants: [
          { displayName: "Ana Paula", clubName: "Club A", seedNumber: 1 },
          { displayName: "Bruno Silva", clubName: "Club B", seedNumber: 2 },
          { displayName: "Carla Dias", clubName: "Club C" },
          { displayName: "Diego Lima", clubName: "Club D" },
          { displayName: "Elena Cruz", clubName: "Club E" },
          { displayName: "Fabio Alves", clubName: "Club F" }
        ]
      }
    });
    expect(partRes.statusCode).toBe(200);

    const genRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/generate`,
      headers: { authorization: "Bearer token-owner" },
      payload: {}
    });
    expect(genRes.statusCode, genRes.body).toBe(200);
    const genState = genRes.json();
    expect(genState.groups).toHaveLength(2);
    expect(genState.isKnockoutProjected).toBe(true);
    expect(genState.knockoutMatches).toHaveLength(3);
    expect(genState.thirdPlaceMatch).toBeTruthy();
    expect(genState.readyToPublish).toBe(false);
    const projSf1 = genState.knockoutMatches.find(
      (m: { roundNumber: number; matchOrder: number }) =>
        m.roundNumber === 1 && m.matchOrder === 1
    );
    expect(projSf1.player1Id).toBeNull();
    expect(projSf1.player2Id).toBeNull();
    expect(projSf1.player1Source?.type).toBe("GROUP_RANK");
    expect(projSf1.player2Source?.type).toBe("GROUP_RANK");

    // Regenerate groups succeeds before any match is scored
    const regenBeforeRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/generate`,
      headers: { authorization: "Bearer token-owner" },
      payload: { randomSeed: 19, onlyIfNoGamesRecorded: true }
    });
    expect(regenBeforeRes.statusCode).toBe(200);
    const regeneratedState = regenBeforeRes.json();
    expect(regeneratedState.groups).toHaveLength(2);

    // Schedule tableNumber and matchTime on first group match while PENDING
    const firstGroupMatch = regeneratedState.groups[0].matches[0];
    const schedRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${firstGroupMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "PENDING", tableNumber: "3", matchTime: "14:30" }
    });
    expect(schedRes.statusCode).toBe(200);
    expect(schedRes.json().groups[0].matches[0].tableNumber).toBe("3");
    expect(schedRes.json().groups[0].matches[0].matchTime).toBe("14:30");

    // Complete all 6 group matches
    for (const grp of regeneratedState.groups) {
      for (const gm of grp.matches) {
        const res = await app.inject({
          method: "PATCH",
          url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${gm.id}`,
          headers: { authorization: "Bearer token-owner" },
          payload: {
            status: "COMPLETED",
            winnerId: gm.player1Id,
            setScores: [
              { p1: 11, p2: 6 },
              { p1: 11, p2: 7 }
            ]
          }
        });
        expect(res.statusCode).toBe(200);
      }
    }

    // Regenerate groups is blocked once a game has been recorded
    const regenAfterRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/generate`,
      headers: { authorization: "Bearer token-owner" },
      payload: { onlyIfNoGamesRecorded: true }
    });
    expect(regenAfterRes.statusCode).toBe(400);

    // Advance to crossover knockout
    const advRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/advance-knockout`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(advRes.statusCode).toBe(200);
    const koState = advRes.json();
    expect(koState.isKnockoutProjected).toBe(false);
    const sf1 = koState.knockoutMatches.find(
      (m: { roundNumber: number; matchOrder: number }) =>
        m.roundNumber === 1 && m.matchOrder === 1
    );
    expect(sf1.player1Id).toBeTruthy();
    expect(sf1.player1Source?.type).toBe("GROUP_RANK");
    const sf2 = koState.knockoutMatches.find(
      (m: { roundNumber: number; matchOrder: number }) =>
        m.roundNumber === 1 && m.matchOrder === 2
    );
    const finalMatch = koState.knockoutMatches.find(
      (m: { roundNumber: number }) => m.roundNumber === 2
    );

    // SF1 manual score + SF2 scoreboard attach & sync
    await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${sf1.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "COMPLETED",
        winnerId: sf1.player1Id,
        setScores: [
          { p1: 11, p2: 5 },
          { p1: 11, p2: 6 },
          { p1: 11, p2: 7 }
        ]
      }
    });

    await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${sf2.id}/scoreboard`,
      headers: { authorization: "Bearer token-owner" },
      payload: { scoreboardSessionId: "sb_standalone_1" }
    });
    setFinishedScoreboard("sb_standalone_1", [
      { gameNumber: 1, team1Points: 11, team2Points: 8 },
      { gameNumber: 2, team1Points: 11, team2Points: 6 },
      { gameNumber: 3, team1Points: 11, team2Points: 9 }
    ]);
    const syncRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${sf2.id}/sync-scoreboard`,
      headers: { authorization: "Bearer token-owner" },
      payload: {}
    });
    expect(syncRes.statusCode).toBe(200);

    // Complete Final & 3rd Place
    const beforeFin = syncRes.json();
    const finRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${finalMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "COMPLETED",
        winnerId: sf1.player1Id,
        setScores: [
          { p1: 11, p2: 4 },
          { p1: 11, p2: 5 },
          { p1: 11, p2: 6 }
        ]
      }
    });
    expect(finRes.statusCode).toBe(200);

    await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${beforeFin.thirdPlaceMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "COMPLETED",
        winnerId: sf1.player2Id,
        setScores: [
          { p1: 11, p2: 7 },
          { p1: 11, p2: 8 }
        ]
      }
    });

    // Downstream 409 guard when flipping SF1 winner
    const conflictRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${sf1.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "COMPLETED",
        winnerId: sf1.player2Id,
        setScores: [
          { p1: 5, p2: 11 },
          { p1: 6, p2: 11 },
          { p1: 7, p2: 11 }
        ]
      }
    });
    expect(conflictRes.statusCode).toBe(409);
    expect(conflictRes.json().error.code).toBe(
      "BRACKET_DOWNSTREAM_MATCH_STARTED"
    );

    // Confirm resetDownstream & re-complete Final + 3rd Place -> Complete category
    const resetRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${sf1.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "COMPLETED",
        winnerId: sf1.player2Id,
        setScores: [
          { p1: 5, p2: 11 },
          { p1: 6, p2: 11 },
          { p1: 7, p2: 11 }
        ],
        resetDownstream: true
      }
    });
    expect(resetRes.statusCode).toBe(200);

    await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${finalMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "COMPLETED",
        winnerId: sf1.player2Id,
        setScores: [
          { p1: 11, p2: 8 },
          { p1: 11, p2: 9 },
          { p1: 11, p2: 7 }
        ]
      }
    });
    await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/matches/${beforeFin.thirdPlaceMatch.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        status: "COMPLETED",
        winnerId: sf1.player1Id,
        setScores: [
          { p1: 11, p2: 6 },
          { p1: 11, p2: 7 }
        ]
      }
    });

    const completeRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${created.id}/categories/${mainEntryId}/bracket/complete`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(completeRes.statusCode).toBe(200);
    const completed = completeRes.json();
    expect(completed.config.engineStatus).toBe("COMPLETED");
    expect(completed.tournament.status).toBe("COMPLETED");
    expect(completed.placementPreview[0].placement).toBe(1);

    // Completed tournament cannot be deleted -> only archived
    const delRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/tournaments/${created.id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delRes.statusCode).toBe(400);
    expect(delRes.json().error.details.reasonCode).toBe(
      "CANNOT_DELETE_COMPLETED_TOURNAMENT"
    );

    // Archiving removes the tournament from public discovery
    const archiveRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${created.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "ARCHIVED" }
    });
    expect(archiveRes.statusCode).toBe(200);
    expect(archiveRes.json().status).toBe("ARCHIVED");

    const publicAfterArchive = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments?name=Independente"
    });
    expect(publicAfterArchive.statusCode).toBe(200);
    expect(publicAfterArchive.json().items).toHaveLength(0);
  });

  it("links standalone participants by @username respecting autoImportTournamentResults, respondToInvite, and showOnProfile", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/tournaments",
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Torneio Perfil Link",
        startsAt: new Date(
          Date.now() + 7 * 24 * 60 * 60 * 1000
        ).toISOString(),
        visibility: "PUBLIC",
        initialCategoryName: "Absoluto",
        initialCategoryCode: "ABS",
        initialMatchFormat: "SINGLES",
        idempotencyKey: randomUUID()
      }
    });
    expect(createRes.statusCode).toBe(201);
    const t = createRes.json();
    const entryId = t.categories[0].id;

    // Add both @rafael_owner (autoImport=true -> ACCEPTED) and @lucas_other (autoImport=false -> PENDING)
    const rosterRes = await app.inject({
      method: "PUT",
      url: `/api/v1/tournaments/${t.id}/categories/${entryId}/bracket/participants`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        participants: [
          { displayName: "Rafael", username: "rafael_owner", seedNumber: 1 },
          { displayName: "Lucas", username: "@lucas_other", seedNumber: 2 }
        ]
      }
    });
    expect(rosterRes.statusCode).toBe(200);
    const parts = rosterRes.json().participants;
    const rafPart = parts.find((p: { displayName: string }) => p.displayName === "Rafael");
    const lucPart = parts.find((p: { displayName: string }) => p.displayName === "Lucas");
    expect(rafPart.linkStatus).toBe("ACCEPTED");
    expect(lucPart.linkStatus).toBe("PENDING");

    // Rafael immediately appears on /profiles/rafael_owner/results; Lucas not yet
    const rafResults = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments/profiles/rafael_owner/results"
    });
    expect(rafResults.statusCode).toBe(200);
    expect(rafResults.json().items).toHaveLength(1);

    const lucBefore = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments/profiles/lucas_other/results"
    });
    expect(lucBefore.statusCode).toBe(200);
    expect(lucBefore.json().items).toHaveLength(0);

    // Lucas accepts pending invite -> appears on profile
    const acceptRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/profiles/me/results/${lucPart.id}/respond`,
      headers: { authorization: "Bearer token-other" },
      payload: { action: "ACCEPT" }
    });
    expect(acceptRes.statusCode).toBe(200);
    expect(acceptRes.json().linkStatus).toBe("ACCEPTED");

    const lucAfterAccept = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments/profiles/lucas_other/results"
    });
    expect(lucAfterAccept.json().items).toHaveLength(1);

    // Lucas hides it on his profile -> hidden publicly, visible to owner
    const hideRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/profiles/me/results/${lucPart.id}`,
      headers: { authorization: "Bearer token-other" },
      payload: { showOnProfile: false }
    });
    expect(hideRes.statusCode).toBe(200);
    expect(hideRes.json().showOnProfile).toBe(false);

    const lucAnonHidden = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments/profiles/lucas_other/results"
    });
    expect(lucAnonHidden.json().items).toHaveLength(0);

    const lucOwnerHidden = await app.inject({
      method: "GET",
      url: "/api/v1/tournaments/profiles/lucas_other/results",
      headers: { authorization: "Bearer token-other" }
    });
    expect(lucOwnerHidden.json().canManageVisibility).toBe(true);
    expect(lucOwnerHidden.json().items).toHaveLength(1);
    expect(lucOwnerHidden.json().items[0].showOnProfile).toBe(false);
  });

  it("enforces 3 included categories, charges 25 coins per extra category, and blocks expired windows and started deletes/reschedules", async () => {
    const futureStartsAt = new Date(
      Date.now() + 5 * 24 * 60 * 60 * 1000
    ).toISOString();

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/tournaments",
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Copa Quota 2026",
        startsAt: futureStartsAt,
        visibility: "PUBLIC",
        initialCategoryName: "Cat 1",
        initialCategoryCode: "CAT1",
        initialMatchFormat: "SINGLES",
        idempotencyKey: randomUUID()
      }
    });
    expect(createRes.statusCode).toBe(201);
    const t = createRes.json();
    const cat1Id = t.categories[0].id;

    // Categories 2 & 3 are included -> balance stays 900
    const cat2Res = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${t.id}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: { name: "Cat 2", code: "CAT2", matchFormat: "SINGLES" }
    });
    expect(cat2Res.statusCode).toBe(201);

    const cat3Res = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${t.id}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: { name: "Cat 3", code: "CAT3", matchFormat: "DOUBLES" }
    });
    expect(cat3Res.statusCode).toBe(201);

    let balRes = await app.inject({
      method: "GET",
      url: "/api/v1/wallet/balance",
      headers: { authorization: "Bearer token-owner" }
    });
    expect(balRes.json().balance).toBe(850);

    // 4th category requires idempotencyKey and costs 25 coins -> 825
    const missingKeyRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${t.id}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: { name: "Cat 4", code: "CAT4", matchFormat: "SINGLES" }
    });
    expect(missingKeyRes.statusCode).toBe(400);

    const cat4Res = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${t.id}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Cat 4",
        code: "CAT4",
        matchFormat: "SINGLES",
        idempotencyKey: randomUUID()
      }
    });
    expect(cat4Res.statusCode).toBe(201);

    balRes = await app.inject({
      method: "GET",
      url: "/api/v1/wallet/balance",
      headers: { authorization: "Bearer token-owner" }
    });
    expect(balRes.json().balance).toBe(825);

    // Start draw on Cat 1 -> locks delete on Cat 1 and locks startsAt reschedule
    await app.inject({
      method: "PUT",
      url: `/api/v1/tournaments/${t.id}/categories/${cat1Id}/bracket/config`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        format: "ROUND_ROBIN_ONLY",
        seedingMode: "SEEDED_SNAKE",
        hasThirdPlaceMatch: false,
        playersPerGroup: 3,
        stageSetRules: { defaultBestOf: 3 }
      }
    });
    await app.inject({
      method: "PUT",
      url: `/api/v1/tournaments/${t.id}/categories/${cat1Id}/bracket/participants`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        participants: [{ displayName: "A" }, { displayName: "B" }]
      }
    });
    const drawRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${t.id}/categories/${cat1Id}/bracket/generate`,
      headers: { authorization: "Bearer token-owner" },
      payload: {}
    });
    expect(drawRes.statusCode).toBe(200);

    const delStartedRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/tournaments/${t.id}/categories/${cat1Id}`,
      headers: { authorization: "Bearer token-owner" }
    });
    expect(delStartedRes.statusCode).toBe(400);
    expect(delStartedRes.json().error.details.reasonCode).toBe(
      "CATEGORY_ALREADY_STARTED"
    );

    // Allowed to update date while no category is finished
    const moveDateRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${t.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        startsAt: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000
        ).toISOString()
      }
    });
    expect(moveDateRes.statusCode).toBe(200);

    // Completed tournament rejects date changes and new categories
    await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${t.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: { status: "COMPLETED" }
    });
    const lockedAfterCloseRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tournaments/${t.id}`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        startsAt: new Date(
          Date.now() + 45 * 24 * 60 * 60 * 1000
        ).toISOString()
      }
    });
    expect(lockedAfterCloseRes.statusCode).toBe(400);
    expect(lockedAfterCloseRes.json().error.details.reasonCode).toBe(
      "STARTS_AT_LOCKED"
    );
    const closedCatRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${t.id}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Cat 5",
        code: "CAT5",
        matchFormat: "SINGLES",
        idempotencyKey: randomUUID()
      }
    });
    expect(closedCatRes.statusCode).toBe(400);
    expect(closedCatRes.json().error.details.reasonCode).toBe(
      "TOURNAMENT_CLOSED"
    );

    // Expired event window (> 7 days past startsAt) rejects new categories
    const oldStartsAt = new Date(
      Date.now() - 10 * 24 * 60 * 60 * 1000
    ).toISOString();
    const expiredTRes = await app.inject({
      method: "POST",
      url: "/api/v1/tournaments",
      headers: { authorization: "Bearer token-owner" },
      payload: {
        name: "Old Event",
        startsAt: oldStartsAt,
        initialCategoryName: "Init",
        initialCategoryCode: "INIT",
        initialMatchFormat: "SINGLES",
        idempotencyKey: randomUUID()
      }
    });
    expect(expiredTRes.statusCode).toBe(201);
    const expiredCatRes = await app.inject({
      method: "POST",
      url: `/api/v1/tournaments/${expiredTRes.json().id}/categories`,
      headers: { authorization: "Bearer token-owner" },
      payload: { name: "Late Cat", code: "LATE", matchFormat: "SINGLES" }
    });
    expect(expiredCatRes.statusCode).toBe(400);
    expect(expiredCatRes.json().error.details.reasonCode).toBe(
      "EVENT_WINDOW_EXPIRED"
    );
  });
});
