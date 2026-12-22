import { AppError } from "../../shared/errors/app-error.js";
import { claimDelegatedResult } from "../leagues/leagues.match-result.repository.js";
import {
  LeaguePlayerLinkStatus as PrismaLeaguePlayerLinkStatus,
  LeagueVisibility as PrismaLeagueVisibility,
  type MatchFormat as PrismaMatchFormat,
  TournamentCategoryEntryStatus as PrismaTournamentCategoryEntryStatus,
  TournamentEngineStatus as PrismaTournamentEngineStatus,
  type TournamentFormat as PrismaTournamentFormat,
  TournamentMatchStageType as PrismaTournamentMatchStageType,
  TournamentMatchStatus as PrismaTournamentMatchStatus,
  TournamentMode as PrismaTournamentMode,
  type TournamentSeedingMode as PrismaTournamentSeedingMode,
  TournamentStatus as PrismaTournamentStatus,
  type Prisma,
  type PrismaClient
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import { parseStageSetRules } from "../leagues/leagues.tournament-engine.js";
import type {
  GroupDraftCreateSpec,
  MatchDraftCreateSpec,
  SetScoreItem,
  StageSetRules,
  TournamentEngineStatus,
  TournamentFormat,
  TournamentMatchStageType,
  TournamentMatchStatus,
  TournamentMatchView,
  TournamentParticipantView,
  TournamentSeedingMode,
  UpdateMatchScorePersistenceInput
} from "../leagues/leagues.tournaments.types.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  type LeagueMatchFormat,
  type LeaguePlayerLinkStatus,
  type LeagueVisibility,
  type PointSchemeRules,
  type TournamentMode,
  type TournamentStatus
} from "../leagues/leagues.types.js";
import type {
  AcceptedStandaloneResultRecord,
  CreatedStandaloneParticipantRecord,
  StandaloneBracketEntryRecord,
  StandaloneCategorySummary,
  StandaloneParticipantPersistenceItem,
  StandaloneTournamentDetail,
  StandaloneTournamentsRepository,
  StandaloneTournamentSummary
} from "./tournaments.types.js";

const parseRules = (raw: Prisma.JsonValue): PointSchemeRules => {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    const rawPlacements =
      typeof rec.placements === "object" &&
      rec.placements !== null &&
      !Array.isArray(rec.placements)
        ? (rec.placements as Record<string, unknown>)
        : {};
    const placements: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawPlacements)) {
      if (typeof v === "number" && Number.isFinite(v)) {
        placements[k] = Math.max(0, Math.trunc(v));
      }
    }
    const participation =
      typeof rec.participation === "number" && Number.isFinite(rec.participation)
        ? Math.max(0, Math.trunc(rec.participation))
        : DEFAULT_POINT_SCHEME_RULES.participation;
    return { placements, participation };
  }
  return DEFAULT_POINT_SCHEME_RULES;
};

const parseSetScores = (raw: Prisma.JsonValue | null): SetScoreItem[] => {
  if (!Array.isArray(raw)) return [];
  const items: SetScoreItem[] = [];
  for (const row of raw) {
    if (
      typeof row === "object" &&
      row !== null &&
      !Array.isArray(row) &&
      typeof (row as { p1?: unknown }).p1 === "number" &&
      typeof (row as { p2?: unknown }).p2 === "number"
    ) {
      items.push({
        p1: Math.max(0, Math.trunc((row as { p1: number }).p1)),
        p2: Math.max(0, Math.trunc((row as { p2: number }).p2))
      });
    }
  }
  return items;
};

const formatStandaloneDisplayPair = (
  p: {
    guestDisplayName: string | null;
    guestClubName: string | null;
    partnerGuestDisplayName: string | null;
    partnerGuestClubName: string | null;
    leaguePlayer: { displayName: string; clubName: string | null } | null;
    partnerPlayer: { displayName: string; clubName: string | null } | null;
  } | null
): { name: string | null; club: string | null } => {
  if (!p) return { name: null, club: null };
  const primary = p.guestDisplayName ?? p.leaguePlayer?.displayName ?? "Player";
  const partner =
    p.partnerGuestDisplayName ?? p.partnerPlayer?.displayName ?? null;
  const name = partner ? `${primary} / ${partner}` : primary;
  const club =
    p.guestClubName ??
    p.leaguePlayer?.clubName ??
    p.partnerGuestClubName ??
    p.partnerPlayer?.clubName ??
    null;
  return { name, club };
};

const tournamentSummarySelect = {
  id: true,
  name: true,
  description: true,
  location: true,
  imageUrl: true,
  startsAt: true,
  endsAt: true,
  status: true,
  mode: true,
  visibility: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      categoryEntries: true
    }
  }
} satisfies Prisma.TournamentSelect;

const categorySummarySelect = {
  id: true,
  tournamentId: true,
  customCategoryCode: true,
  customCategoryName: true,
  matchFormat: true,
  displayOrder: true,
  format: true,
  engineStatus: true,
  publishedAt: true,
  updatedAt: true,
  category: {
    select: {
      code: true,
      name: true,
      matchFormat: true
    }
  },
  _count: {
    select: {
      participants: true
    }
  }
} satisfies Prisma.TournamentCategoryEntrySelect;

const tournamentDetailSelect = {
  ...tournamentSummarySelect,
  categoryEntries: {
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    select: categorySummarySelect
  }
} satisfies Prisma.TournamentSelect;

const entryDetailSelect = {
  id: true,
  tournamentId: true,
  customCategoryCode: true,
  customCategoryName: true,
  matchFormat: true,
  displayOrder: true,
  pointSchemeSnapshot: true,
  format: true,
  seedingMode: true,
  hasThirdPlaceMatch: true,
  playersPerGroup: true,
  advancingPerGroup: true,
  stageSetRules: true,
  engineStatus: true,
  publishedAt: true,
  category: {
    select: {
      code: true,
      name: true,
      matchFormat: true
    }
  },
  groups: {
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      tournamentCategoryEntryId: true,
      name: true,
      displayOrder: true
    }
  },
  participants: {
    orderBy: [{ seedNumber: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      tournamentCategoryEntryId: true,
      leaguePlayerId: true,
      partnerPlayerId: true,
      guestDisplayName: true,
      guestClubName: true,
      userId: true,
      linkStatus: true,
      partnerGuestDisplayName: true,
      partnerGuestClubName: true,
      partnerUserId: true,
      partnerLinkStatus: true,
      seedNumber: true,
      groupId: true,
      manualTiebreakOrder: true,
      finalPlacement: true,
      leaguePlayer: {
        select: { displayName: true, clubName: true }
      },
      partnerPlayer: {
        select: { displayName: true, clubName: true }
      },
      user: {
        select: { avatarUrl: true, profile: { select: { username: true } } }
      },
      partnerUser: {
        select: { avatarUrl: true, profile: { select: { username: true } } }
      }
    }
  },
  matches: {
    orderBy: [
      { stageType: "asc" },
      { roundNumber: "asc" },
      { matchOrder: "asc" }
    ],
    select: {
      id: true,
      tournamentCategoryEntryId: true,
      stageType: true,
      roundNumber: true,
      matchOrder: true,
      groupId: true,
      player1Id: true,
      player2Id: true,
      winnerId: true,
      bestOfSets: true,
      player1SetsWon: true,
      player2SetsWon: true,
      setScores: true,
      tableNumber: true,
      matchTime: true,
      status: true,
      nextMatchId: true,
      nextMatchSlot: true,
      loserNextMatchId: true,
      loserNextMatchSlot: true,
      scoreboardSessionId: true,
      player1: {
        select: {
          guestDisplayName: true,
          guestClubName: true,
          partnerGuestDisplayName: true,
          partnerGuestClubName: true,
          leaguePlayer: { select: { displayName: true, clubName: true } },
          partnerPlayer: { select: { displayName: true, clubName: true } }
        }
      },
      player2: {
        select: {
          guestDisplayName: true,
          guestClubName: true,
          partnerGuestDisplayName: true,
          partnerGuestClubName: true,
          leaguePlayer: { select: { displayName: true, clubName: true } },
          partnerPlayer: { select: { displayName: true, clubName: true } }
        }
      }
    }
  }
} satisfies Prisma.TournamentCategoryEntrySelect;

const toSummary = (
  record: Prisma.TournamentGetPayload<{ select: typeof tournamentSummarySelect }>
): StandaloneTournamentSummary => ({
  id: record.id,
  name: record.name,
  description: record.description,
  location: record.location,
  imageUrl: record.imageUrl ?? null,
  startsAt: record.startsAt,
  endsAt: record.endsAt ?? null,
  status: record.status as TournamentStatus,
  mode: record.mode as TournamentMode,
  visibility: record.visibility as LeagueVisibility,
  createdById: record.createdById,
  categoriesCount: record._count.categoryEntries,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toCategorySummary = (
  record: Prisma.TournamentCategoryEntryGetPayload<{
    select: typeof categorySummarySelect;
  }>
): StandaloneCategorySummary => ({
  id: record.id,
  tournamentId: record.tournamentId,
  code: record.customCategoryCode ?? record.category?.code ?? "OPEN",
  name: record.customCategoryName ?? record.category?.name ?? "Open Category",
  matchFormat: (record.matchFormat ??
    record.category?.matchFormat ??
    "SINGLES") as LeagueMatchFormat,
  displayOrder: record.displayOrder,
  format: (record.format as TournamentFormat | null) ?? null,
  engineStatus: record.engineStatus as TournamentEngineStatus,
  participantsCount: record._count.participants,
  publishedAt: record.publishedAt,
  updatedAt: record.updatedAt
});

const toDetail = (
  record: Prisma.TournamentGetPayload<{ select: typeof tournamentDetailSelect }>
): StandaloneTournamentDetail => ({
  ...toSummary(record),
  canManage: false,
  categories: record.categoryEntries.map(toCategorySummary)
});

const toBracketEntry = (
  raw: Prisma.TournamentCategoryEntryGetPayload<{
    select: typeof entryDetailSelect;
  }>
): StandaloneBracketEntryRecord => {
  const participants: TournamentParticipantView[] = raw.participants.map(
    (p) => ({
      id: p.id,
      tournamentCategoryEntryId: p.tournamentCategoryEntryId,
      leaguePlayerId: p.leaguePlayerId ?? p.id,
      displayName:
        p.guestDisplayName ?? p.leaguePlayer?.displayName ?? "Player",
      clubName: p.guestClubName ?? p.leaguePlayer?.clubName ?? null,
      partnerPlayerId: p.partnerPlayerId ?? null,
      partnerDisplayName:
        p.partnerGuestDisplayName ?? p.partnerPlayer?.displayName ?? null,
      partnerClubName:
        p.partnerGuestClubName ?? p.partnerPlayer?.clubName ?? null,
      userId: p.userId ?? null,
      linkedUsername: p.user?.profile?.username ?? null,
      avatarUrl: p.user?.avatarUrl ?? null,
      linkStatus: (p.linkStatus ?? "UNLINKED") as LeaguePlayerLinkStatus,
      partnerUserId: p.partnerUserId ?? null,
      partnerLinkedUsername: p.partnerUser?.profile?.username ?? null,
      partnerAvatarUrl: p.partnerUser?.avatarUrl ?? null,
      partnerLinkStatus: (p.partnerLinkStatus ?? "UNLINKED") as LeaguePlayerLinkStatus,
      seedNumber: p.seedNumber,
      groupId: p.groupId,
      manualTiebreakOrder: p.manualTiebreakOrder,
      finalPlacement: p.finalPlacement
    })
  );

  const matches: TournamentMatchView[] = raw.matches.map((m) => {
    const p1 = formatStandaloneDisplayPair(m.player1);
    const p2 = formatStandaloneDisplayPair(m.player2);
    return {
      id: m.id,
      tournamentCategoryEntryId: m.tournamentCategoryEntryId,
      stageType: m.stageType as TournamentMatchStageType,
      roundNumber: m.roundNumber,
      matchOrder: m.matchOrder,
      groupId: m.groupId,
      player1Id: m.player1Id,
      player2Id: m.player2Id,
      winnerId: m.winnerId,
      player1Name: p1.name,
      player2Name: p2.name,
      player1ClubName: p1.club,
      player2ClubName: p2.club,
      bestOfSets: m.bestOfSets,
      player1SetsWon: m.player1SetsWon,
      player2SetsWon: m.player2SetsWon,
      setScores: parseSetScores(m.setScores),
      tableNumber: m.tableNumber ?? null,
      matchTime: m.matchTime ?? null,
      status: m.status as TournamentMatchStatus,
      nextMatchId: m.nextMatchId,
      nextMatchSlot: m.nextMatchSlot,
      loserNextMatchId: m.loserNextMatchId,
      loserNextMatchSlot: m.loserNextMatchSlot,
      scoreboardSessionId: m.scoreboardSessionId
    };
  });

  return {
    entryId: raw.id,
    tournamentId: raw.tournamentId,
    customCategoryName:
      raw.customCategoryName ?? raw.category?.name ?? "Open Category",
    customCategoryCode: raw.customCategoryCode ?? raw.category?.code ?? "OPEN",
    matchFormat: (raw.matchFormat ??
      raw.category?.matchFormat ??
      "SINGLES") as LeagueMatchFormat,
    displayOrder: raw.displayOrder,
    pointSchemeSnapshot: parseRules(raw.pointSchemeSnapshot),
    format: (raw.format as TournamentFormat | null) ?? null,
    seedingMode: raw.seedingMode as TournamentSeedingMode,
    hasThirdPlaceMatch: raw.hasThirdPlaceMatch,
    playersPerGroup: raw.playersPerGroup,
    advancingPerGroup: raw.advancingPerGroup,
    stageSetRules: parseStageSetRules(raw.stageSetRules),
    engineStatus: raw.engineStatus as TournamentEngineStatus,
    publishedAt: raw.publishedAt,
    participants,
    groups: raw.groups,
    matches
  };
};

const sortMatchesForFkInsertion = (
  matches: MatchDraftCreateSpec[]
): MatchDraftCreateSpec[] => {
  const rankOrder = (m: MatchDraftCreateSpec): number => {
    if (m.stageType === "GROUP") return 0;
    if (m.stageType === "THIRD_PLACE") return 1;
    return 1000 - m.roundNumber;
  };
  return matches.slice().sort((a, b) => rankOrder(a) - rankOrder(b));
};

export class PrismaStandaloneTournamentsRepository
  implements StandaloneTournamentsRepository
{
  public constructor(private readonly prisma: PrismaClient) {}

  public async searchPublic(filters: {
    name?: string | undefined;
    status?: TournamentStatus | undefined;
    page: number;
    limit: number;
  }): Promise<{
    items: StandaloneTournamentSummary[];
    page: number;
    limit: number;
    total: number;
  }> {
    if (filters.status === "DRAFT" || filters.status === "ARCHIVED") {
      return {
        items: [],
        page: filters.page,
        limit: filters.limit,
        total: 0
      };
    }

    const trimmed = filters.name?.trim();
    const where: Prisma.TournamentWhereInput = {
      leagueId: null,
      visibility: PrismaLeagueVisibility.PUBLIC,
      status: filters.status
        ? (filters.status as PrismaTournamentStatus)
        : {
            notIn: [
              PrismaTournamentStatus.DRAFT,
              PrismaTournamentStatus.ARCHIVED
            ]
          },
      ...(trimmed
        ? {
            OR: [
              { name: { contains: trimmed, mode: "insensitive" } },
              { description: { contains: trimmed, mode: "insensitive" } },
              { location: { contains: trimmed, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const [rows, total] = await Promise.all([
      this.prisma.tournament.findMany({
        where,
        orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }],
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
        select: tournamentSummarySelect
      }),
      this.prisma.tournament.count({ where })
    ]);

    return {
      items: rows.map(toSummary),
      page: filters.page,
      limit: filters.limit,
      total
    };
  }

  public async listMine(userId: string): Promise<StandaloneTournamentSummary[]> {
    const rows = await this.prisma.tournament.findMany({
      where: {
        leagueId: null,
        OR: [{ createdById: userId }, { managers: { some: { userId } } }]
      },
      orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }],
      select: tournamentSummarySelect
    });

    return rows.map(toSummary);
  }

  public async findDetailById(
    tournamentId: string
  ): Promise<StandaloneTournamentDetail | null> {
    const row = await this.prisma.tournament.findFirst({
      where: { id: tournamentId, leagueId: null },
      select: tournamentDetailSelect
    });
    return row ? toDetail(row) : null;
  }

  public async hasManager(tournamentId: string, userId: string) {
    return (await this.prisma.tournamentManager.count({ where: { tournamentId, userId } })) > 0;
  }

  public async create(params: {
    createdById: string;
    name: string;
    description: string | null;
    location: string | null;
    imageUrl: string | null;
    startsAt: Date;
    endsAt: Date | null;
    visibility: LeagueVisibility;
    initialCategoryName: string;
    initialCategoryCode: string;
    initialMatchFormat: LeagueMatchFormat;
  }): Promise<StandaloneTournamentDetail> {
    try {
      const created = await this.prisma.tournament.create({
        data: {
          leagueId: null,
          seasonId: null,
          createdById: params.createdById,
          name: params.name,
          description: params.description,
          location: params.location,
          imageUrl: params.imageUrl,
          startsAt: params.startsAt,
          endsAt: params.endsAt,
          status: PrismaTournamentStatus.DRAFT,
          mode: PrismaTournamentMode.MANAGED_BRACKET,
          visibility: params.visibility as PrismaLeagueVisibility,
          categoryEntries: {
            create: {
              customCategoryName: params.initialCategoryName,
              customCategoryCode: params.initialCategoryCode,
              matchFormat: params.initialMatchFormat as PrismaMatchFormat,
              displayOrder: 1,
              status: PrismaTournamentCategoryEntryStatus.ACTIVE,
              pointSchemeSnapshot:
                DEFAULT_POINT_SCHEME_RULES as unknown as Prisma.InputJsonValue
            }
          }
        },
        select: tournamentDetailSelect
      });
      return toDetail(created);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async update(
    tournamentId: string,
    data: {
      name?: string | undefined;
      description?: string | null | undefined;
      location?: string | null | undefined;
      imageUrl?: string | null | undefined;
      startsAt?: Date | undefined;
      endsAt?: Date | null | undefined;
      status?: TournamentStatus | undefined;
      visibility?: LeagueVisibility | undefined;
    }
  ): Promise<StandaloneTournamentDetail | null> {
    const existing = await this.prisma.tournament.findFirst({
      where: { id: tournamentId, leagueId: null },
      select: { id: true }
    });
    if (!existing) return null;

    const updated = await this.prisma.tournament.update({
      where: { id: tournamentId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.location !== undefined ? { location: data.location } : {}),
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl } : {}),
        ...(data.startsAt !== undefined ? { startsAt: data.startsAt } : {}),
        ...(data.endsAt !== undefined ? { endsAt: data.endsAt } : {}),
        ...(data.status !== undefined
          ? { status: data.status as PrismaTournamentStatus }
          : {}),
        ...(data.visibility !== undefined
          ? { visibility: data.visibility as PrismaLeagueVisibility }
          : {})
      },
      select: tournamentDetailSelect
    });

    return toDetail(updated);
  }

  public async delete(tournamentId: string): Promise<boolean> {
    const res = await this.prisma.tournament.deleteMany({
      where: { id: tournamentId, leagueId: null }
    });
    return res.count > 0;
  }

  public async createCategory(
    tournamentId: string,
    data: {
      name: string;
      code: string;
      matchFormat: LeagueMatchFormat;
      displayOrder: number;
    }
  ): Promise<StandaloneCategorySummary> {
    const created = await this.prisma.tournamentCategoryEntry.create({
      data: {
        tournamentId,
        categoryId: null,
        customCategoryName: data.name,
        customCategoryCode: data.code,
        matchFormat: data.matchFormat as PrismaMatchFormat,
        displayOrder: data.displayOrder,
        status: PrismaTournamentCategoryEntryStatus.ACTIVE,
        pointSchemeSnapshot:
          DEFAULT_POINT_SCHEME_RULES as unknown as Prisma.InputJsonValue
      },
      select: categorySummarySelect
    });
    return toCategorySummary(created);
  }

  public async updateCategory(
    tournamentId: string,
    entryId: string,
    data: {
      name?: string | undefined;
      code?: string | undefined;
      matchFormat?: LeagueMatchFormat | undefined;
      displayOrder?: number | undefined;
    }
  ): Promise<StandaloneCategorySummary | null> {
    const existing = await this.prisma.tournamentCategoryEntry.findFirst({
      where: { id: entryId, tournamentId, tournament: { leagueId: null } },
      select: { id: true }
    });
    if (!existing) return null;

    const updated = await this.prisma.tournamentCategoryEntry.update({
      where: { id: entryId },
      data: {
        ...(data.name !== undefined ? { customCategoryName: data.name } : {}),
        ...(data.code !== undefined ? { customCategoryCode: data.code } : {}),
        ...(data.matchFormat !== undefined
          ? { matchFormat: data.matchFormat as PrismaMatchFormat }
          : {}),
        ...(data.displayOrder !== undefined
          ? { displayOrder: data.displayOrder }
          : {})
      },
      select: categorySummarySelect
    });
    return toCategorySummary(updated);
  }

  public async deleteCategory(
    tournamentId: string,
    entryId: string
  ): Promise<boolean> {
    const res = await this.prisma.tournamentCategoryEntry.deleteMany({
      where: { id: entryId, tournamentId, tournament: { leagueId: null } }
    });
    return res.count > 0;
  }

  public async getCategoryEntry(
    tournamentId: string,
    entryId: string
  ): Promise<StandaloneBracketEntryRecord | null> {
    const entry = await this.prisma.tournamentCategoryEntry.findFirst({
      where: {
        id: entryId,
        tournamentId,
        tournament: { leagueId: null }
      },
      select: entryDetailSelect
    });
    return entry ? toBracketEntry(entry) : null;
  }

  public async saveConfig(
    entryId: string,
    input: {
      format: TournamentFormat;
      seedingMode: TournamentSeedingMode;
      hasThirdPlaceMatch: boolean;
      playersPerGroup: number | null;
      advancingPerGroup: number | null;
      stageSetRules: StageSetRules;
    }
  ): Promise<void> {
    try {
      await this.prisma.tournamentCategoryEntry.update({
        where: { id: entryId },
        data: {
          format: input.format as PrismaTournamentFormat,
          seedingMode: input.seedingMode as PrismaTournamentSeedingMode,
          hasThirdPlaceMatch: input.hasThirdPlaceMatch,
          playersPerGroup: input.playersPerGroup,
          advancingPerGroup: input.advancingPerGroup,
          stageSetRules: input.stageSetRules as unknown as Prisma.InputJsonValue
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async replaceParticipants(
    entryId: string,
    participants: StandaloneParticipantPersistenceItem[]
  ): Promise<CreatedStandaloneParticipantRecord[]> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.tournamentMatch.deleteMany({
          where: { tournamentCategoryEntryId: entryId }
        });
        await tx.tournamentParticipant.deleteMany({
          where: { tournamentCategoryEntryId: entryId }
        });
        await tx.tournamentGroup.deleteMany({
          where: { tournamentCategoryEntryId: entryId }
        });

        const created: CreatedStandaloneParticipantRecord[] = [];
        for (const p of participants) {
          const row = await tx.tournamentParticipant.create({
            data: {
              tournamentCategoryEntryId: entryId,
              leaguePlayerId: null,
              guestDisplayName: p.displayName,
              guestClubName: p.clubName ?? null,
              userId: p.userId ?? null,
              linkStatus: p.linkStatus as PrismaLeaguePlayerLinkStatus,
              partnerGuestDisplayName: p.partnerDisplayName ?? null,
              partnerGuestClubName: p.partnerClubName ?? null,
              partnerUserId: p.partnerUserId ?? null,
              partnerLinkStatus: p.partnerLinkStatus as PrismaLeaguePlayerLinkStatus,
              seedNumber: p.seedNumber ?? null
            },
            select: {
              id: true,
              guestDisplayName: true,
              userId: true,
              linkStatus: true,
              partnerGuestDisplayName: true,
              partnerUserId: true,
              partnerLinkStatus: true
            }
          });
          created.push({
            id: row.id,
            displayName: row.guestDisplayName ?? p.displayName,
            userId: row.userId ?? null,
            linkStatus: row.linkStatus as LeaguePlayerLinkStatus,
            partnerDisplayName: row.partnerGuestDisplayName ?? null,
            partnerUserId: row.partnerUserId ?? null,
            partnerLinkStatus: row.partnerLinkStatus as LeaguePlayerLinkStatus
          });
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: entryId },
          data: {
            engineStatus: PrismaTournamentEngineStatus.SETUP,
            publishedAt: null
          }
        });

        return created;
      });
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async saveGeneratedDraw(params: {
    entryId: string;
    engineStatus: TournamentEngineStatus;
    groups: GroupDraftCreateSpec[];
    matches: MatchDraftCreateSpec[];
  }): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.tournamentMatch.deleteMany({
          where: { tournamentCategoryEntryId: params.entryId }
        });
        await tx.tournamentParticipant.updateMany({
          where: { tournamentCategoryEntryId: params.entryId },
          data: {
            groupId: null,
            manualTiebreakOrder: null,
            finalPlacement: null
          }
        });
        await tx.tournamentGroup.deleteMany({
          where: { tournamentCategoryEntryId: params.entryId }
        });

        const groupIdMap = new Map<string, string>();
        for (const grp of params.groups) {
          const createdGroup = await tx.tournamentGroup.create({
            data: {
              tournamentCategoryEntryId: params.entryId,
              name: grp.name,
              displayOrder: grp.displayOrder
            },
            select: { id: true }
          });
          groupIdMap.set(grp.tempId, createdGroup.id);

          if (grp.participantIds.length > 0) {
            await tx.tournamentParticipant.updateMany({
              where: {
                id: { in: grp.participantIds },
                tournamentCategoryEntryId: params.entryId
              },
              data: { groupId: createdGroup.id }
            });
          }
        }

        const matchIdMap = new Map<string, string>();
        const orderedMatches = sortMatchesForFkInsertion(params.matches);
        for (const m of orderedMatches) {
          const created = await tx.tournamentMatch.create({
            data: {
              tournamentCategoryEntryId: params.entryId,
              stageType: m.stageType as PrismaTournamentMatchStageType,
              roundNumber: m.roundNumber,
              matchOrder: m.matchOrder,
              groupId: m.groupTempId
                ? (groupIdMap.get(m.groupTempId) ?? null)
                : null,
              player1Id: m.player1ParticipantId,
              player2Id: m.player2ParticipantId,
              winnerId: m.winnerParticipantId,
              bestOfSets: m.bestOfSets,
              player1SetsWon: 0,
              player2SetsWon: 0,
              setScores: [] as unknown as Prisma.InputJsonValue,
              status: m.status as PrismaTournamentMatchStatus,
              nextMatchId: m.nextMatchTempId
                ? (matchIdMap.get(m.nextMatchTempId) ?? null)
                : null,
              nextMatchSlot: m.nextMatchSlot,
              loserNextMatchId: m.loserNextMatchTempId
                ? (matchIdMap.get(m.loserNextMatchTempId) ?? null)
                : null,
              loserNextMatchSlot: m.loserNextMatchSlot
            },
            select: { id: true }
          });
          matchIdMap.set(m.tempId, created.id);
        }

        const updatedEntry = await tx.tournamentCategoryEntry.update({
          where: { id: params.entryId },
          data: {
            engineStatus: params.engineStatus as PrismaTournamentEngineStatus,
            publishedAt: null
          },
          select: { tournamentId: true }
        });

        await tx.tournament.updateMany({
          where: {
            id: updatedEntry.tournamentId,
            status: PrismaTournamentStatus.DRAFT
          },
          data: { status: PrismaTournamentStatus.IN_PROGRESS }
        });
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async saveKnockoutStageMatches(params: {
    entryId: string;
    engineStatus: TournamentEngineStatus;
    matches: MatchDraftCreateSpec[];
  }): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.tournamentMatch.deleteMany({
          where: {
            tournamentCategoryEntryId: params.entryId,
            stageType: {
              in: [
                PrismaTournamentMatchStageType.KNOCKOUT,
                PrismaTournamentMatchStageType.THIRD_PLACE
              ]
            }
          }
        });

        const matchIdMap = new Map<string, string>();
        const orderedMatches = sortMatchesForFkInsertion(params.matches);
        for (const m of orderedMatches) {
          const created = await tx.tournamentMatch.create({
            data: {
              tournamentCategoryEntryId: params.entryId,
              stageType: m.stageType as PrismaTournamentMatchStageType,
              roundNumber: m.roundNumber,
              matchOrder: m.matchOrder,
              groupId: null,
              player1Id: m.player1ParticipantId,
              player2Id: m.player2ParticipantId,
              winnerId: m.winnerParticipantId,
              bestOfSets: m.bestOfSets,
              player1SetsWon: 0,
              player2SetsWon: 0,
              setScores: [] as unknown as Prisma.InputJsonValue,
              status: m.status as PrismaTournamentMatchStatus,
              nextMatchId: m.nextMatchTempId
                ? (matchIdMap.get(m.nextMatchTempId) ?? null)
                : null,
              nextMatchSlot: m.nextMatchSlot,
              loserNextMatchId: m.loserNextMatchTempId
                ? (matchIdMap.get(m.loserNextMatchTempId) ?? null)
                : null,
              loserNextMatchSlot: m.loserNextMatchSlot
            },
            select: { id: true }
          });
          matchIdMap.set(m.tempId, created.id);
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: params.entryId },
          data: {
            engineStatus: params.engineStatus as PrismaTournamentEngineStatus,
            publishedAt: null
          }
        });
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async updateGroupTiebreaks(
    entryId: string,
    groupId: string,
    orderedParticipantIds: string[]
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        for (let idx = 0; idx < orderedParticipantIds.length; idx += 1) {
          await tx.tournamentParticipant.updateMany({
            where: {
              id: orderedParticipantIds[idx]!,
              tournamentCategoryEntryId: entryId,
              groupId
            },
            data: {
              manualTiebreakOrder: idx + 1
            }
          });
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async applyMatchScoreAndProgression(params: {
    entryId: string;
    matchId: string;
    update: UpdateMatchScorePersistenceInput;
    clearedDownstreamMatchIds: string[];
    downstreamSlotUpdates: Array<{
      targetMatchId: string;
      slot: 1 | 2;
      participantId: string | null;
    }>;
    nextEngineStatus: TournamentEngineStatus;
  }): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        if (params.update.delegated) {
          await claimDelegatedResult(tx, params.entryId, params.matchId, params.update.delegated);
        }
        if (params.update.correction) {
          const { actorUserId, ...previous } = params.update.correction;
          await tx.adminAuditLog.create({
            data: {
              actorUserId,
              action: "TOURNAMENT_RESULT_CORRECTED",
              entityType: "TournamentMatch",
              entityId: params.matchId,
              metadata: {
                previous,
                next: {
                  status: params.update.status,
                  winnerId: params.update.winnerId,
                  setScores: params.update.setScores
                }
              }
            }
          });
        }
        const directTargetIds = new Set(
          params.downstreamSlotUpdates.map((u) => u.targetMatchId)
        );
        const indirectDownstreamIds = params.clearedDownstreamMatchIds.filter(
          (id) => !directTargetIds.has(id)
        );

        if (params.clearedDownstreamMatchIds.length > 0) {
          await tx.tournamentMatch.updateMany({
            where: {
              id: { in: params.clearedDownstreamMatchIds },
              tournamentCategoryEntryId: params.entryId
            },
            data: {
              status: PrismaTournamentMatchStatus.PENDING,
              winnerId: null,
              player1SetsWon: 0,
              player2SetsWon: 0,
              setScores: [] as unknown as Prisma.InputJsonValue,
              scoreboardSessionId: null,
              umpireUserId: null,
              scoringRevision: { increment: 1 }
            }
          });
        }

        if (indirectDownstreamIds.length > 0) {
          await tx.tournamentMatch.updateMany({
            where: {
              id: { in: indirectDownstreamIds },
              tournamentCategoryEntryId: params.entryId
            },
            data: {
              player1Id: null,
              player2Id: null
            }
          });
        }

        await tx.tournamentMatch.update({
          where: {
            id: params.matchId,
            ...(params.update.delegated ? {} : {
              OR: [{ umpireUserId: null }, { status: { in: ["COMPLETED", "WALKOVER"] } }]
            })
          },
          data: {
            scoringRevision: { increment: 1 },
            status: params.update.status as PrismaTournamentMatchStatus,
            winnerId: params.update.winnerId,
            player1SetsWon: params.update.player1SetsWon,
            player2SetsWon: params.update.player2SetsWon,
            setScores: params.update.setScores as unknown as Prisma.InputJsonValue,
            ...(params.update.tableNumber !== undefined
              ? { tableNumber: params.update.tableNumber }
              : {}),
            ...(params.update.matchTime !== undefined
              ? { matchTime: params.update.matchTime }
              : {})
          }
        }).catch((error: unknown) => {
          if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
            throw new AppError({
              code: "TOURNAMENT_MATCH_CONFLICT",
              messageKey: "errors.tournament.match_conflict",
              statusCode: 409
            });
          }
          throw error;
        });

        for (const slotUpdate of params.downstreamSlotUpdates) {
          await tx.tournamentMatch.update({
            where: { id: slotUpdate.targetMatchId },
            data: {
              ...(slotUpdate.slot === 1
                ? { player1Id: slotUpdate.participantId }
                : { player2Id: slotUpdate.participantId }),
              umpireUserId: null,
              scoreboardSessionId: null,
              scoringRevision: { increment: 1 }
            }
          });
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: params.entryId },
          data: {
            engineStatus:
              params.nextEngineStatus as PrismaTournamentEngineStatus,
            publishedAt: null
          }
        });
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async updateParticipant(
    entryId: string,
    participantId: string,
    data: {
      guestDisplayName?: string | undefined;
      guestClubName?: string | null | undefined;
      userId?: string | null | undefined;
      linkStatus?: LeaguePlayerLinkStatus | undefined;
      showOnProfile?: boolean | undefined;
      partnerGuestDisplayName?: string | null | undefined;
      partnerGuestClubName?: string | null | undefined;
      partnerUserId?: string | null | undefined;
      partnerLinkStatus?: LeaguePlayerLinkStatus | undefined;
      partnerShowOnProfile?: boolean | undefined;
    }
  ): Promise<boolean> {
    try {
      const updateData: Prisma.TournamentParticipantUncheckedUpdateManyInput = {};
      if (data.guestDisplayName !== undefined) {
        updateData.guestDisplayName = data.guestDisplayName;
      }
      if (data.guestClubName !== undefined) {
        updateData.guestClubName = data.guestClubName;
      }
      if (data.userId !== undefined) {
        updateData.userId = data.userId;
      }
      if (data.linkStatus !== undefined) {
        updateData.linkStatus = data.linkStatus as PrismaLeaguePlayerLinkStatus;
      }
      if (data.showOnProfile !== undefined) {
        updateData.showOnProfile = data.showOnProfile;
      }
      if (data.partnerGuestDisplayName !== undefined) {
        updateData.partnerGuestDisplayName = data.partnerGuestDisplayName;
      }
      if (data.partnerGuestClubName !== undefined) {
        updateData.partnerGuestClubName = data.partnerGuestClubName;
      }
      if (data.partnerUserId !== undefined) {
        updateData.partnerUserId = data.partnerUserId;
      }
      if (data.partnerLinkStatus !== undefined) {
        updateData.partnerLinkStatus =
          data.partnerLinkStatus as PrismaLeaguePlayerLinkStatus;
      }
      if (data.partnerShowOnProfile !== undefined) {
        updateData.partnerShowOnProfile = data.partnerShowOnProfile;
      }

      const res = await this.prisma.tournamentParticipant.updateMany({
        where: {
          id: participantId,
          tournamentCategoryEntryId: entryId
        },
        data: updateData
      });
      return res.count > 0;
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async updateMatchSchedule(
    entryId: string,
    matchId: string,
    tableNumber: string | null,
    matchTime: string | null
  ): Promise<void> {
    try {
      await this.prisma.tournamentMatch.updateMany({
        where: {
          id: matchId,
          tournamentCategoryEntryId: entryId
        },
        data: {
          tableNumber,
          matchTime
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async attachScoreboardSession(
    entryId: string,
    matchId: string,
    scoreboardSessionId: string
  ): Promise<void> {
    try {
      const attached = await this.prisma.tournamentMatch.updateMany({
        where: {
          id: matchId,
          tournamentCategoryEntryId: entryId,
          umpireUserId: null,
          scoreboardSessionId: null
        },
        data: {
          scoreboardSessionId,
          scoringRevision: { increment: 1 },
          status: PrismaTournamentMatchStatus.IN_PROGRESS
        }
      });
      if (!attached.count) throw new AppError({
        code: "TOURNAMENT_MATCH_CONFLICT",
        messageKey: "errors.tournament.match_conflict",
        statusCode: 409
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async completeCategoryPlacements(params: {
    tournamentId: string;
    entryId: string;
    participantPlacements: Array<{ participantId: string; finalPlacement: number }>;
  }): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const item of params.participantPlacements) {
          await tx.tournamentParticipant.updateMany({
            where: {
              id: item.participantId,
              tournamentCategoryEntryId: params.entryId
            },
            data: {
              finalPlacement: item.finalPlacement
            }
          });
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: params.entryId },
          data: {
            engineStatus: PrismaTournamentEngineStatus.COMPLETED,
            publishedAt: new Date()
          }
        });

        const remainingIncomplete = await tx.tournamentCategoryEntry.count({
          where: {
            tournamentId: params.tournamentId,
            publishedAt: null
          }
        });
        if (remainingIncomplete === 0) {
          await tx.tournament.update({
            where: { id: params.tournamentId },
            data: { status: PrismaTournamentStatus.COMPLETED }
          });
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async listAcceptedProfileResults(
    userId: string
  ): Promise<AcceptedStandaloneResultRecord[]> {
    const rows = await this.prisma.tournamentParticipant.findMany({
      where: {
        tournamentCategoryEntry: {
          tournament: {
            leagueId: null,
            status: { not: PrismaTournamentStatus.CANCELLED }
          }
        },
        OR: [
          {
            userId,
            linkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED
          },
          {
            partnerUserId: userId,
            partnerLinkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED
          }
        ]
      },
      orderBy: [
        { tournamentCategoryEntry: { tournament: { startsAt: "desc" } } },
        { createdAt: "desc" }
      ],
      select: {
        id: true,
        guestDisplayName: true,
        userId: true,
        showOnProfile: true,
        partnerGuestDisplayName: true,
        partnerUserId: true,
        partnerShowOnProfile: true,
        finalPlacement: true,
        tournamentCategoryEntry: {
          select: {
            id: true,
            customCategoryName: true,
            customCategoryCode: true,
            matchFormat: true,
            engineStatus: true,
            tournament: {
              select: {
                id: true,
                name: true,
                location: true,
                startsAt: true,
                status: true,
                visibility: true,
                createdById: true
              }
            }
          }
        }
      }
    });

    return rows.map((row) => {
      const isPrimary = row.userId === userId;
      const primaryName = row.guestDisplayName ?? "Player";
      const partnerName = row.partnerGuestDisplayName ?? null;

      return {
        participantId: row.id,
        tournamentId: row.tournamentCategoryEntry.tournament.id,
        tournamentName: row.tournamentCategoryEntry.tournament.name,
        location: row.tournamentCategoryEntry.tournament.location ?? null,
        startsAt: row.tournamentCategoryEntry.tournament.startsAt,
        tournamentStatus: row.tournamentCategoryEntry.tournament
          .status as TournamentStatus,
        tournamentVisibility: row.tournamentCategoryEntry.tournament
          .visibility as LeagueVisibility,
        tournamentCreatedById:
          row.tournamentCategoryEntry.tournament.createdById,
        categoryId: row.tournamentCategoryEntry.id,
        categoryName:
          row.tournamentCategoryEntry.customCategoryName ?? "Category",
        categoryCode: row.tournamentCategoryEntry.customCategoryCode ?? "OPEN",
        matchFormat: row.tournamentCategoryEntry
          .matchFormat as LeagueMatchFormat,
        playerDisplayName: isPrimary ? primaryName : (partnerName ?? primaryName),
        partnerDisplayName: isPrimary ? partnerName : primaryName,
        finalPlacement: row.finalPlacement ?? null,
        engineStatus: row.tournamentCategoryEntry
          .engineStatus as TournamentEngineStatus,
        showOnProfile: isPrimary ? row.showOnProfile : row.partnerShowOnProfile
      };
    });
  }

  public async updateParticipantProfileVisibility(
    participantId: string,
    userId: string,
    showOnProfile: boolean
  ): Promise<{ participantId: string; showOnProfile: boolean } | null> {
    const existing = await this.prisma.tournamentParticipant.findFirst({
      where: {
        id: participantId,
        tournamentCategoryEntry: {
          tournament: { leagueId: null }
        },
        OR: [
          { userId, linkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED },
          {
            partnerUserId: userId,
            partnerLinkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED
          }
        ]
      },
      select: {
        id: true,
        userId: true,
        partnerUserId: true
      }
    });

    if (!existing) {
      return null;
    }

    const isPrimary = existing.userId === userId;
    await this.prisma.tournamentParticipant.update({
      where: { id: existing.id },
      data: isPrimary ? { showOnProfile } : { partnerShowOnProfile: showOnProfile }
    });

    return {
      participantId: existing.id,
      showOnProfile
    };
  }

  public async respondToParticipantLinkInvite(
    participantId: string,
    userId: string,
    action: "ACCEPT" | "DECLINE"
  ): Promise<{
    participantId: string;
    role: "PRIMARY" | "PARTNER";
    linkStatus: LeaguePlayerLinkStatus;
  } | null> {
    const existing = await this.prisma.tournamentParticipant.findFirst({
      where: {
        id: participantId,
        tournamentCategoryEntry: {
          tournament: { leagueId: null }
        },
        OR: [{ userId }, { partnerUserId: userId }]
      },
      select: {
        id: true,
        userId: true,
        linkStatus: true,
        partnerUserId: true,
        partnerLinkStatus: true
      }
    });

    if (!existing) {
      return null;
    }

    const role: "PRIMARY" | "PARTNER" =
      existing.userId === userId ? "PRIMARY" : "PARTNER";
    const currentStatus =
      role === "PRIMARY" ? existing.linkStatus : existing.partnerLinkStatus;

    if (currentStatus !== PrismaLeaguePlayerLinkStatus.PENDING) {
      throw new Error("INVITE_ALREADY_RESPONDED");
    }

    const nextStatus =
      action === "ACCEPT"
        ? PrismaLeaguePlayerLinkStatus.ACCEPTED
        : PrismaLeaguePlayerLinkStatus.DECLINED;

    await this.prisma.tournamentParticipant.update({
      where: { id: existing.id },
      data:
        role === "PRIMARY"
          ? {
              linkStatus: nextStatus,
              ...(action === "ACCEPT" ? { showOnProfile: true } : {})
            }
          : {
              partnerLinkStatus: nextStatus,
              ...(action === "ACCEPT" ? { partnerShowOnProfile: true } : {})
            }
    });

    return {
      participantId: existing.id,
      role,
      linkStatus: nextStatus as LeaguePlayerLinkStatus
    };
  }
}
