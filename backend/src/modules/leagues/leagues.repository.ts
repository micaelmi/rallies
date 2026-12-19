import {
  LeagueBillingStatus as PrismaLeagueBillingStatus,
  LeagueMemberRole as PrismaLeagueMemberRole,
  LeaguePlayerInviteStatus as PrismaLeaguePlayerInviteStatus,
  LeaguePlayerLinkStatus as PrismaLeaguePlayerLinkStatus,
  LeagueVisibility as PrismaLeagueVisibility,
  type MatchFormat as PrismaMatchFormat,
  type TournamentCategoryEntryStatus as PrismaTournamentCategoryEntryStatus,
  type TournamentMode as PrismaTournamentMode,
  TournamentStatus as PrismaTournamentStatus,
  type Prisma,
  type PrismaClient
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  LeaguePlayerAlreadyLinkedError,
  LeagueResourceNotFoundError,
  LeagueValidationError,
  UnauthorizedLeagueActionError,
  type AcceptedPlayerLeagueRecord,
  type CreateCategoryInput,
  type CreateLeaguePersistenceInput,
  type CreatePlayerPersistenceInput,
  type CreatePointSchemeInput,
  type CreateSeasonInput,
  type CreateStagePersistenceInput,
  type LeagueBillingStatus,
  type LeagueCategoryView,
  type LeagueDetail,
  type LeagueInviteResponseAction,
  type LeagueMatchFormat,
  type LeagueMemberRole,
  type LeagueMemberView,
  type LeaguePlayerGender,
  type LeaguePlayerInviteStatus,
  type LeaguePlayerInviteView,
  type LeaguePlayerLinkStatus,
  type LeaguePlayerView,
  type LeaguePointSchemeView,
  type LeagueSeasonView,
  type LeaguesRepository,
  type LeagueSummary,
  type LeagueVisibility,
  type MergeConflictItem,
  type MergeConflictResolution,
  type MergePreviewResponse,
  type MergeResultResponse,
  type PointSchemeRules,
  type SaveStageResultPersistenceRow,
  type StageCategoryEntryDetail,
  type StageEntryForStandings,
  type TournamentCategoryEntryStatus,
  type TournamentCategoryEntrySummary,
  type TournamentMode,
  type TournamentResultView,
  type TournamentStageView,
  type TournamentStatus,
  type UpdateCategoryInput,
  type UpdateLeaguePersistenceInput,
  type UpdatePlayerPersistenceInput,
  type UpdatePointSchemeInput,
  type UpdateSeasonInput,
  type UpdateStagePersistenceInput
} from "./leagues.types.js";

const parseRules = (raw: Prisma.JsonValue): PointSchemeRules => {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    const rawPlacements =
      typeof record.placements === "object" &&
      record.placements !== null &&
      !Array.isArray(record.placements)
        ? (record.placements as Record<string, unknown>)
        : {};
    const placements: Record<string, number> = {};
    for (const [key, val] of Object.entries(rawPlacements)) {
      if (typeof val === "number" && Number.isFinite(val)) {
        placements[key] = Math.max(0, Math.trunc(val));
      }
    }
    const participation =
      typeof record.participation === "number" &&
      Number.isFinite(record.participation)
        ? Math.max(0, Math.trunc(record.participation))
        : DEFAULT_POINT_SCHEME_RULES.participation;
    return { placements, participation };
  }
  return DEFAULT_POINT_SCHEME_RULES;
};

const resolveUserFullName = (user?: {
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
} | null): string | null => {
  if (!user) return null;
  const full = user.fullName?.trim();
  if (full) return full;
  const combined = [user.firstName?.trim(), user.lastName?.trim()]
    .filter(Boolean)
    .join(" ")
    .trim();
  return combined || null;
};

const memberSelect = {
  id: true,
  leagueId: true,
  userId: true,
  role: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      firstName: true,
      lastName: true,
      fullName: true,
      avatarUrl: true,
      profile: {
        select: {
          username: true
        }
      }
    }
  }
} satisfies Prisma.LeagueMemberSelect;

const categorySelect = {
  id: true,
  seasonId: true,
  code: true,
  name: true,
  description: true,
  displayOrder: true,
  awardsYearEndPrizes: true,
  matchFormat: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.LeagueCategorySelect;

const seasonSelect = {
  id: true,
  leagueId: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  categories: {
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    select: categorySelect
  }
} satisfies Prisma.LeagueSeasonSelect;

const pointSchemeSelect = {
  id: true,
  leagueId: true,
  name: true,
  isDefault: true,
  rules: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.LeaguePointSchemeSelect;

const playerSelect = {
  id: true,
  leagueId: true,
  displayName: true,
  normalizedName: true,
  clubName: true,
  affiliation: true,
  countryCode: true,
  birthDate: true,
  gender: true,
  rating: true,
  userId: true,
  linkStatus: true,
  showOnProfile: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      firstName: true,
      lastName: true,
      fullName: true,
      avatarUrl: true,
      profile: {
        select: {
          username: true
        }
      }
    }
  },
  invites: {
    where: {
      status: PrismaLeaguePlayerInviteStatus.PENDING
    },
    orderBy: [{ createdAt: "desc" }],
    take: 1,
    select: {
      id: true
    }
  }
} satisfies Prisma.LeaguePlayerSelect;

const inviteSelect = {
  id: true,
  leaguePlayerId: true,
  invitedUserId: true,
  invitedByUserId: true,
  status: true,
  respondedAt: true,
  createdAt: true,
  updatedAt: true,
  leaguePlayer: {
    select: {
      id: true,
      displayName: true,
      clubName: true,
      league: {
        select: {
          id: true,
          slug: true,
          name: true,
          logoUrl: true
        }
      }
    }
  },
  invitedUser: {
    select: {
      profile: {
        select: {
          username: true
        }
      }
    }
  },
  invitedByUser: {
    select: {
      firstName: true,
      lastName: true,
      fullName: true,
      profile: {
        select: {
          username: true
        }
      }
    }
  }
} satisfies Prisma.LeaguePlayerInviteSelect;

const stageSelect = {
  id: true,
  leagueId: true,
  seasonId: true,
  eventId: true,
  createdById: true,
  stageNumber: true,
  name: true,
  location: true,
  startsAt: true,
  status: true,
  mode: true,
  createdAt: true,
  updatedAt: true,
  categoryEntries: {
    select: {
      id: true,
      tournamentId: true,
      categoryId: true,
      status: true,
      pointSchemeSnapshot: true,
      updatedAt: true,
      _count: {
        select: {
          results: true
        }
      }
    }
  }
} satisfies Prisma.TournamentSelect;

const leagueDetailSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  logoUrl: true,
  ownerId: true,
  visibility: true,
  monthlyCoinCost: true,
  billingStatus: true,
  lastBilledAt: true,
  billingExpiresAt: true,
  createdAt: true,
  updatedAt: true,
  members: {
    orderBy: [{ createdAt: "asc" }],
    select: memberSelect
  },
  seasons: {
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    select: seasonSelect
  },
  pointSchemes: {
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    select: pointSchemeSelect
  },
  tournaments: {
    orderBy: [{ stageNumber: "asc" }, { startsAt: "asc" }],
    select: stageSelect
  },
  _count: {
    select: {
      players: true
    }
  }
} satisfies Prisma.LeagueSelect;

const leagueSummarySelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  logoUrl: true,
  ownerId: true,
  visibility: true,
  monthlyCoinCost: true,
  billingStatus: true,
  billingExpiresAt: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      seasons: true,
      tournaments: true,
      players: true
    }
  }
} satisfies Prisma.LeagueSelect;

const resultSelect = {
  id: true,
  tournamentCategoryEntryId: true,
  leaguePlayerId: true,
  partnerPlayerId: true,
  placement: true,
  pointsAwarded: true,
  isWalkover: true,
  createdAt: true,
  updatedAt: true,
  leaguePlayer: {
    select: {
      displayName: true,
      clubName: true,
      userId: true,
      linkStatus: true,
      user: {
        select: {
          avatarUrl: true
        }
      }
    }
  },
  partnerPlayer: {
    select: {
      displayName: true,
      clubName: true,
      userId: true,
      linkStatus: true,
      user: {
        select: {
          avatarUrl: true
        }
      }
    }
  }
} satisfies Prisma.TournamentResultSelect;

const toMemberView = (
  record: Prisma.LeagueMemberGetPayload<{ select: typeof memberSelect }>
): LeagueMemberView => ({
  id: record.id,
  leagueId: record.leagueId,
  userId: record.userId,
  username: record.user?.profile?.username ?? null,
  fullName: resolveUserFullName(record.user),
  avatarUrl: record.user?.avatarUrl ?? null,
  role: record.role as LeagueMemberRole,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toCategoryView = (
  record: Prisma.LeagueCategoryGetPayload<{ select: typeof categorySelect }>
): LeagueCategoryView => ({
  id: record.id,
  seasonId: record.seasonId,
  code: record.code,
  name: record.name,
  description: record.description,
  displayOrder: record.displayOrder,
  awardsYearEndPrizes: record.awardsYearEndPrizes,
  matchFormat: record.matchFormat as LeagueMatchFormat,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toSeasonView = (
  record: Prisma.LeagueSeasonGetPayload<{ select: typeof seasonSelect }>
): LeagueSeasonView => ({
  id: record.id,
  leagueId: record.leagueId,
  name: record.name,
  isActive: record.isActive,
  categories: record.categories.map(toCategoryView),
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toPointSchemeView = (
  record: Prisma.LeaguePointSchemeGetPayload<{ select: typeof pointSchemeSelect }>
): LeaguePointSchemeView => ({
  id: record.id,
  leagueId: record.leagueId,
  name: record.name,
  isDefault: record.isDefault,
  rules: parseRules(record.rules),
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toPlayerView = (
  record: Prisma.LeaguePlayerGetPayload<{ select: typeof playerSelect }>
): LeaguePlayerView => ({
  id: record.id,
  leagueId: record.leagueId,
  displayName: record.displayName,
  normalizedName: record.normalizedName,
  clubName: record.clubName,
  affiliation: record.affiliation,
  countryCode: record.countryCode,
  birthDate: record.birthDate ? record.birthDate.toISOString().slice(0, 10) : null,
  gender: (record.gender as LeaguePlayerGender | null) ?? null,
  rating: record.rating ?? null,
  userId: record.userId,
  linkStatus: record.linkStatus as LeaguePlayerLinkStatus,
  linkedUsername: record.user?.profile?.username ?? null,
  linkedFullName: resolveUserFullName(record.user),
  linkedAvatarUrl: record.user?.avatarUrl ?? null,
  pendingInviteId: record.invites?.[0]?.id ?? null,
  showOnProfile: record.showOnProfile ?? true,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toInviteView = (
  record: Prisma.LeaguePlayerInviteGetPayload<{ select: typeof inviteSelect }>
): LeaguePlayerInviteView => ({
  id: record.id,
  leagueId: record.leaguePlayer.league.id,
  leagueSlug: record.leaguePlayer.league.slug,
  leagueName: record.leaguePlayer.league.name,
  leagueLogoUrl: record.leaguePlayer.league.logoUrl,
  leaguePlayerId: record.leaguePlayerId,
  playerDisplayName: record.leaguePlayer.displayName,
  playerClubName: record.leaguePlayer.clubName,
  invitedUserId: record.invitedUserId,
  invitedUsername: record.invitedUser?.profile?.username ?? null,
  invitedByUserId: record.invitedByUserId,
  invitedByName:
    resolveUserFullName(record.invitedByUser) ??
    (record.invitedByUser?.profile?.username
      ? `@${record.invitedByUser.profile.username}`
      : null),
  status: record.status as LeaguePlayerInviteStatus,
  respondedAt: record.respondedAt,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toStageView = (
  record: Prisma.TournamentGetPayload<{ select: typeof stageSelect }>
): TournamentStageView => ({
  id: record.id,
  leagueId: record.leagueId,
  seasonId: record.seasonId,
  eventId: record.eventId,
  createdById: record.createdById,
  stageNumber: record.stageNumber,
  name: record.name,
  location: record.location,
  startsAt: record.startsAt,
  status: record.status as TournamentStatus,
  mode: record.mode as TournamentMode,
    categoryEntries: record.categoryEntries.map(
      (entry): TournamentCategoryEntrySummary => ({
        id: entry.id,
        tournamentId: entry.tournamentId,
        categoryId: entry.categoryId ?? "",
        status: entry.status as TournamentCategoryEntryStatus,
        pointSchemeSnapshot: parseRules(entry.pointSchemeSnapshot),
        resultsCount: entry._count.results,
        updatedAt: entry.updatedAt
      })
    ),
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toResultView = (
  record: Prisma.TournamentResultGetPayload<{ select: typeof resultSelect }>
): TournamentResultView => {
  const playerAccepted =
    record.leaguePlayer.linkStatus === "ACCEPTED" &&
    Boolean(record.leaguePlayer.userId);
  const partnerAccepted =
    record.partnerPlayer?.linkStatus === "ACCEPTED" &&
    Boolean(record.partnerPlayer.userId);

  return {
    id: record.id,
    tournamentCategoryEntryId: record.tournamentCategoryEntryId,
    leaguePlayerId: record.leaguePlayerId,
    leaguePlayerName: record.leaguePlayer.displayName,
    leaguePlayerClubName: record.leaguePlayer.clubName,
    leaguePlayerLinkedUserId: playerAccepted ? record.leaguePlayer.userId : null,
    leaguePlayerAvatarUrl: playerAccepted
      ? (record.leaguePlayer.user?.avatarUrl ?? null)
      : null,
    partnerPlayerId: record.partnerPlayerId,
    partnerPlayerName: record.partnerPlayer?.displayName ?? null,
    partnerPlayerClubName: record.partnerPlayer?.clubName ?? null,
    partnerLinkedUserId: partnerAccepted
      ? (record.partnerPlayer?.userId ?? null)
      : null,
    partnerAvatarUrl: partnerAccepted
      ? (record.partnerPlayer?.user?.avatarUrl ?? null)
      : null,
    placement: record.placement,
    pointsAwarded: record.pointsAwarded,
    isWalkover: record.isWalkover,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
};

const toLeagueSummary = (
  record: Prisma.LeagueGetPayload<{ select: typeof leagueSummarySelect }>
): LeagueSummary => ({
  id: record.id,
  slug: record.slug,
  name: record.name,
  description: record.description,
  logoUrl: record.logoUrl,
  ownerId: record.ownerId,
  visibility: record.visibility as LeagueVisibility,
  monthlyCoinCost: record.monthlyCoinCost,
  billingStatus: record.billingStatus as LeagueBillingStatus,
  billingExpiresAt: record.billingExpiresAt,
  seasonsCount: record._count.seasons,
  stagesCount: record._count.tournaments,
  playersCount: record._count.players,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toLeagueDetail = (
  record: Prisma.LeagueGetPayload<{ select: typeof leagueDetailSelect }>
): LeagueDetail => ({
  id: record.id,
  slug: record.slug,
  name: record.name,
  description: record.description,
  logoUrl: record.logoUrl,
  ownerId: record.ownerId,
  visibility: record.visibility as LeagueVisibility,
  monthlyCoinCost: record.monthlyCoinCost,
  billingStatus: record.billingStatus as LeagueBillingStatus,
  lastBilledAt: record.lastBilledAt,
  billingExpiresAt: record.billingExpiresAt,
  canManage: false,
  seasons: record.seasons.map(toSeasonView),
  pointSchemes: record.pointSchemes.map(toPointSchemeView),
  stages: record.tournaments.map(toStageView),
  members: record.members.map(toMemberView),
  playersCount: record._count.players,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

export class PrismaLeaguesRepository implements LeaguesRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async createLeague(
    ownerId: string,
    data: CreateLeaguePersistenceInput
  ): Promise<LeagueDetail> {
    try {
      const created = await this.prisma.league.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description,
          logoUrl: data.logoUrl,
          ownerId,
          visibility: data.visibility as PrismaLeagueVisibility,
          monthlyCoinCost: data.monthlyCoinCost,
          billingStatus: data.billingStatus as PrismaLeagueBillingStatus,
          lastBilledAt: data.lastBilledAt,
          billingExpiresAt: data.billingExpiresAt,
          billingCycleKey: data.billingCycleKey,
          members: {
            create: {
              userId: ownerId,
              role: PrismaLeagueMemberRole.OWNER
            }
          },
          seasons: {
            create: {
              name: data.initialSeasonName,
              isActive: true
            }
          },
          pointSchemes: {
            create: {
              name: data.defaultPointSchemeName,
              isDefault: true,
              rules: data.defaultPointSchemeRules as unknown as Prisma.InputJsonValue
            }
          }
        },
        select: leagueDetailSelect
      });

      return toLeagueDetail(created);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async findLeagueBySlugOrId(
    slugOrId: string
  ): Promise<LeagueDetail | null> {
    const found = await this.prisma.league.findFirst({
      where: {
        OR: [{ slug: slugOrId }, { id: slugOrId }]
      },
      select: leagueDetailSelect
    });

    return found ? toLeagueDetail(found) : null;
  }

  public async searchPublicLeagues(filters: {
    name?: string;
    page: number;
    limit: number;
  }): Promise<{
    items: LeagueSummary[];
    page: number;
    limit: number;
    total: number;
  }> {
    const where: Prisma.LeagueWhereInput = {
      visibility: PrismaLeagueVisibility.PUBLIC,
      ...(filters.name
        ? {
            OR: [
              { name: { contains: filters.name, mode: "insensitive" } },
              { description: { contains: filters.name, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const skip = (filters.page - 1) * filters.limit;

    const [rows, total] = await Promise.all([
      this.prisma.league.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: filters.limit,
        select: leagueSummarySelect
      }),
      this.prisma.league.count({ where })
    ]);

    return {
      items: rows.map(toLeagueSummary),
      page: filters.page,
      limit: filters.limit,
      total
    };
  }

  public async listManagedLeagues(userId: string): Promise<LeagueSummary[]> {
    const rows = await this.prisma.league.findMany({
      where: {
        OR: [
          { ownerId: userId },
          { members: { some: { userId } } }
        ]
      },
      orderBy: [{ updatedAt: "desc" }],
      select: leagueSummarySelect
    });

    return rows.map(toLeagueSummary);
  }

  public async updateLeague(
    leagueId: string,
    data: UpdateLeaguePersistenceInput
  ): Promise<LeagueDetail> {
    try {
      const updated = await this.prisma.league.update({
        where: { id: leagueId },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {}),
          ...(data.visibility !== undefined
            ? { visibility: data.visibility as PrismaLeagueVisibility }
            : {})
        },
        select: leagueDetailSelect
      });

      return toLeagueDetail(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async renewLeagueBilling(
    leagueId: string,
    params: {
      lastBilledAt: Date;
      billingExpiresAt: Date;
      billingCycleKey: string;
    }
  ): Promise<LeagueDetail> {
    const updated = await this.prisma.league.update({
      where: { id: leagueId },
      data: {
        billingStatus: PrismaLeagueBillingStatus.ACTIVE,
        lastBilledAt: params.lastBilledAt,
        billingExpiresAt: params.billingExpiresAt,
        billingCycleKey: params.billingCycleKey
      },
      select: leagueDetailSelect
    });

    return toLeagueDetail(updated);
  }

  public async findUserByIdentifier(input: {
    userId?: string;
    username?: string;
  }): Promise<{ id: string } | null> {
    if (input.userId) {
      return this.prisma.user.findUnique({
        where: { id: input.userId },
        select: { id: true }
      });
    }
    if (input.username) {
      const profile = await this.prisma.profile.findUnique({
        where: { username: input.username },
        select: { userId: true }
      });
      return profile ? { id: profile.userId } : null;
    }
    return null;
  }

  public async upsertLeagueMember(
    leagueId: string,
    userId: string,
    role: LeagueMemberRole
  ): Promise<LeagueMemberView> {
    try {
      const member = await this.prisma.leagueMember.upsert({
        where: {
          leagueId_userId: { leagueId, userId }
        },
        update: {
          role: role as PrismaLeagueMemberRole
        },
        create: {
          leagueId,
          userId,
          role: role as PrismaLeagueMemberRole
        },
        select: memberSelect
      });
      return toMemberView(member);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async removeLeagueMember(
    leagueId: string,
    userId: string
  ): Promise<boolean> {
    const result = await this.prisma.leagueMember.deleteMany({
      where: {
        leagueId,
        userId,
        role: { not: PrismaLeagueMemberRole.OWNER }
      }
    });
    return result.count > 0;
  }

  public async createSeason(
    leagueId: string,
    data: CreateSeasonInput
  ): Promise<LeagueSeasonView> {
    try {
      const season = await this.prisma.$transaction(async (tx) => {
        if (data.isActive) {
          await tx.leagueSeason.updateMany({
            where: { leagueId, isActive: true },
            data: { isActive: false }
          });
        }
        return tx.leagueSeason.create({
          data: {
            leagueId,
            name: data.name,
            isActive: data.isActive
          },
          select: seasonSelect
        });
      });

      return toSeasonView(season);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async updateSeason(
    leagueId: string,
    seasonId: string,
    data: UpdateSeasonInput
  ): Promise<LeagueSeasonView | null> {
    try {
      const existing = await this.prisma.leagueSeason.findFirst({
        where: { id: seasonId, leagueId },
        select: { id: true }
      });
      if (!existing) return null;

      const updated = await this.prisma.$transaction(async (tx) => {
        if (data.isActive) {
          await tx.leagueSeason.updateMany({
            where: { leagueId, isActive: true, id: { not: seasonId } },
            data: { isActive: false }
          });
        }
        return tx.leagueSeason.update({
          where: { id: seasonId },
          data: {
            ...(data.name !== undefined ? { name: data.name } : {}),
            ...(data.isActive !== undefined ? { isActive: data.isActive } : {})
          },
          select: seasonSelect
        });
      });

      return toSeasonView(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async findSeasonById(
    leagueId: string,
    seasonId: string
  ): Promise<LeagueSeasonView | null> {
    const season = await this.prisma.leagueSeason.findFirst({
      where: { id: seasonId, leagueId },
      select: seasonSelect
    });
    return season ? toSeasonView(season) : null;
  }

  public async createCategory(
    seasonId: string,
    data: CreateCategoryInput
  ): Promise<LeagueCategoryView> {
    try {
      const created = await this.prisma.leagueCategory.create({
        data: {
          seasonId,
          code: data.code,
          name: data.name,
          description: data.description,
          displayOrder: data.displayOrder,
          awardsYearEndPrizes: data.awardsYearEndPrizes,
          matchFormat: data.matchFormat as PrismaMatchFormat
        },
        select: categorySelect
      });
      return toCategoryView(created);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async updateCategory(
    leagueId: string,
    seasonId: string,
    categoryId: string,
    data: UpdateCategoryInput
  ): Promise<LeagueCategoryView | null> {
    try {
      const existing = await this.prisma.leagueCategory.findFirst({
        where: {
          id: categoryId,
          seasonId,
          season: { leagueId }
        },
        select: { id: true }
      });
      if (!existing) return null;

      const updated = await this.prisma.leagueCategory.update({
        where: { id: categoryId },
        data: {
          ...(data.code !== undefined ? { code: data.code } : {}),
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(data.displayOrder !== undefined
            ? { displayOrder: data.displayOrder }
            : {}),
          ...(data.awardsYearEndPrizes !== undefined
            ? { awardsYearEndPrizes: data.awardsYearEndPrizes }
            : {}),
          ...(data.matchFormat !== undefined
            ? { matchFormat: data.matchFormat as PrismaMatchFormat }
            : {})
        },
        select: categorySelect
      });

      return toCategoryView(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async deleteCategory(
    leagueId: string,
    seasonId: string,
    categoryId: string
  ): Promise<boolean> {
    const result = await this.prisma.leagueCategory.deleteMany({
      where: {
        id: categoryId,
        seasonId,
        season: { leagueId }
      }
    });
    return result.count > 0;
  }

  public async findCategoryById(
    leagueId: string,
    categoryId: string
  ): Promise<LeagueCategoryView | null> {
    const category = await this.prisma.leagueCategory.findFirst({
      where: {
        id: categoryId,
        season: { leagueId }
      },
      select: categorySelect
    });
    return category ? toCategoryView(category) : null;
  }

  public async createPointScheme(
    leagueId: string,
    data: CreatePointSchemeInput
  ): Promise<LeaguePointSchemeView> {
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        if (data.isDefault) {
          await tx.leaguePointScheme.updateMany({
            where: { leagueId, isDefault: true },
            data: { isDefault: false }
          });
        }
        return tx.leaguePointScheme.create({
          data: {
            leagueId,
            name: data.name,
            isDefault: data.isDefault,
            rules: data.rules as unknown as Prisma.InputJsonValue
          },
          select: pointSchemeSelect
        });
      });
      return toPointSchemeView(created);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async updatePointScheme(
    leagueId: string,
    schemeId: string,
    data: UpdatePointSchemeInput
  ): Promise<LeaguePointSchemeView | null> {
    try {
      const existing = await this.prisma.leaguePointScheme.findFirst({
        where: { id: schemeId, leagueId },
        select: { id: true }
      });
      if (!existing) return null;

      const updated = await this.prisma.$transaction(async (tx) => {
        if (data.isDefault) {
          await tx.leaguePointScheme.updateMany({
            where: { leagueId, isDefault: true, id: { not: schemeId } },
            data: { isDefault: false }
          });
        }
        return tx.leaguePointScheme.update({
          where: { id: schemeId },
          data: {
            ...(data.name !== undefined ? { name: data.name } : {}),
            ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
            ...(data.rules !== undefined
              ? { rules: data.rules as unknown as Prisma.InputJsonValue }
              : {})
          },
          select: pointSchemeSelect
        });
      });

      return toPointSchemeView(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async listPlayers(
    leagueId: string,
    search?: string
  ): Promise<LeaguePlayerView[]> {
    const trimmed = search?.trim();
    const rows = await this.prisma.leaguePlayer.findMany({
      where: {
        leagueId,
        ...(trimmed
          ? {
              OR: [
                { displayName: { contains: trimmed, mode: "insensitive" } },
                { clubName: { contains: trimmed, mode: "insensitive" } }
              ]
            }
          : {})
      },
      orderBy: [{ displayName: "asc" }],
      select: playerSelect
    });

    return rows.map(toPlayerView);
  }

  public async findPlayersByIds(
    leagueId: string,
    playerIds: string[]
  ): Promise<LeaguePlayerView[]> {
    if (playerIds.length === 0) return [];
    const rows = await this.prisma.leaguePlayer.findMany({
      where: {
        leagueId,
        id: { in: playerIds }
      },
      select: playerSelect
    });
    return rows.map(toPlayerView);
  }

  public async createPlayer(
    leagueId: string,
    data: CreatePlayerPersistenceInput
  ): Promise<LeaguePlayerView> {
    const created = await this.prisma.leaguePlayer.create({
      data: {
        leagueId,
        displayName: data.displayName,
        normalizedName: data.normalizedName,
        clubName: data.clubName,
        affiliation: data.affiliation,
        countryCode: data.countryCode,
        birthDate: data.birthDate,
        gender: data.gender,
        rating: data.rating
      },
      select: playerSelect
    });
    return toPlayerView(created);
  }

  public async updatePlayer(
    leagueId: string,
    playerId: string,
    data: UpdatePlayerPersistenceInput
  ): Promise<LeaguePlayerView | null> {
    const existing = await this.prisma.leaguePlayer.findFirst({
      where: { id: playerId, leagueId },
      select: { id: true }
    });
    if (!existing) return null;

    const updated = await this.prisma.leaguePlayer.update({
      where: { id: playerId },
      data: {
        ...(data.displayName !== undefined
          ? { displayName: data.displayName }
          : {}),
        ...(data.normalizedName !== undefined
          ? { normalizedName: data.normalizedName }
          : {}),
        ...(data.clubName !== undefined ? { clubName: data.clubName } : {}),
        ...(data.affiliation !== undefined
          ? { affiliation: data.affiliation }
          : {}),
        ...(data.countryCode !== undefined
          ? { countryCode: data.countryCode }
          : {}),
        ...(data.birthDate !== undefined ? { birthDate: data.birthDate } : {}),
        ...(data.gender !== undefined ? { gender: data.gender } : {}),
        ...(data.rating !== undefined ? { rating: data.rating } : {})
      },
      select: playerSelect
    });

    return toPlayerView(updated);
  }

  private async loadMergeInspection(
    tx: Prisma.TransactionClient,
    leagueId: string,
    sourcePlayerId: string,
    targetPlayerId: string
  ) {
    const [sourcePlayer, targetPlayer] = await Promise.all([
      tx.leaguePlayer.findFirst({
        where: { id: sourcePlayerId, leagueId },
        select: playerSelect
      }),
      tx.leaguePlayer.findFirst({
        where: { id: targetPlayerId, leagueId },
        select: playerSelect
      })
    ]);

    if (!sourcePlayer || !targetPlayer) {
      return null;
    }

    const involvementSelect = {
      id: true,
      tournamentCategoryEntryId: true,
      leaguePlayerId: true,
      partnerPlayerId: true,
      placement: true,
      pointsAwarded: true,
      isWalkover: true,
      tournamentCategoryEntry: {
        select: {
          tournament: {
            select: {
              id: true,
              name: true,
              stageNumber: true
            }
          },
          category: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }
    } satisfies Prisma.TournamentResultSelect;

    const [sourceRows, targetRows] = await Promise.all([
      tx.tournamentResult.findMany({
        where: {
          OR: [
            { leaguePlayerId: sourcePlayerId },
            { partnerPlayerId: sourcePlayerId }
          ]
        },
        select: involvementSelect
      }),
      tx.tournamentResult.findMany({
        where: {
          OR: [
            { leaguePlayerId: targetPlayerId },
            { partnerPlayerId: targetPlayerId }
          ]
        },
        select: involvementSelect
      })
    ]);

    const targetByEntry = new Map(
      targetRows.map((row) => [row.tournamentCategoryEntryId, row])
    );

    const conflicts: MergeConflictItem[] = [];
    for (const src of sourceRows) {
      const tgt = targetByEntry.get(src.tournamentCategoryEntryId);
      if (!tgt) continue;
      conflicts.push({
        tournamentCategoryEntryId: src.tournamentCategoryEntryId,
        tournamentId: src.tournamentCategoryEntry.tournament.id,
        tournamentName: src.tournamentCategoryEntry.tournament.name,
        stageNumber: src.tournamentCategoryEntry.tournament.stageNumber,
        categoryId: src.tournamentCategoryEntry.category?.id ?? "",
        categoryName: src.tournamentCategoryEntry.category?.name ?? "",
        sourcePlacement: src.placement,
        sourcePoints: src.pointsAwarded,
        targetPlacement: tgt.placement,
        targetPoints: tgt.pointsAwarded,
        sourceRole: src.leaguePlayerId === sourcePlayerId ? "PRIMARY" : "PARTNER",
        targetRole: tgt.leaguePlayerId === targetPlayerId ? "PRIMARY" : "PARTNER"
      });
    }

    return {
      sourcePlayer,
      targetPlayer,
      sourceRows,
      targetRows,
      targetByEntry,
      conflicts
    };
  }

  public async getMergePreview(
    leagueId: string,
    sourcePlayerId: string,
    targetPlayerId: string
  ): Promise<MergePreviewResponse | null> {
    return this.prisma.$transaction(async (tx) => {
      const inspection = await this.loadMergeInspection(
        tx,
        leagueId,
        sourcePlayerId,
        targetPlayerId
      );
      if (!inspection) return null;

      return {
        sourcePlayer: toPlayerView(inspection.sourcePlayer),
        targetPlayer: toPlayerView(inspection.targetPlayer),
        sourceResultCount: inspection.sourceRows.length,
        targetResultCount: inspection.targetRows.length,
        conflicts: inspection.conflicts
      };
    });
  }

  public async mergePlayers(
    leagueId: string,
    sourcePlayerId: string,
    targetPlayerId: string,
    conflictResolution: MergeConflictResolution
  ): Promise<MergeResultResponse | null> {
    return this.prisma.$transaction(async (tx) => {
      const inspection = await this.loadMergeInspection(
        tx,
        leagueId,
        sourcePlayerId,
        targetPlayerId
      );
      if (!inspection) return null;

      let reassignedCount = 0;
      let resolvedConflictsCount = 0;

      for (const src of inspection.sourceRows) {
        const tgt = inspection.targetByEntry.get(src.tournamentCategoryEntryId);

        if (!tgt) {
          // No conflict in this entry: reassign source reference to target
          if (src.leaguePlayerId === sourcePlayerId) {
            await tx.tournamentResult.update({
              where: { id: src.id },
              data: { leaguePlayerId: targetPlayerId }
            });
          } else if (src.partnerPlayerId === sourcePlayerId) {
            await tx.tournamentResult.update({
              where: { id: src.id },
              data: { partnerPlayerId: targetPlayerId }
            });
          }
          reassignedCount += 1;
          continue;
        }

        // Conflict exists in the same (stage, category) entry
        resolvedConflictsCount += 1;

        if (src.id === tgt.id) {
          // Both source and target were recorded on the exact same row (e.g. doubles partners)
          if (src.leaguePlayerId === targetPlayerId && src.partnerPlayerId === sourcePlayerId) {
            await tx.tournamentResult.update({
              where: { id: src.id },
              data: { partnerPlayerId: null }
            });
          } else if (
            src.leaguePlayerId === sourcePlayerId &&
            src.partnerPlayerId === targetPlayerId
          ) {
            await tx.tournamentResult.update({
              where: { id: src.id },
              data: { leaguePlayerId: targetPlayerId, partnerPlayerId: null }
            });
          }
          continue;
        }

        const shouldKeepSource =
          conflictResolution === "KEEP_HIGHER_POINTS" &&
          src.pointsAwarded > tgt.pointsAwarded;

        if (shouldKeepSource) {
          // Delete target row first so unique constraint is freed, then reassign source row to target
          await tx.tournamentResult.delete({ where: { id: tgt.id } });
          if (src.leaguePlayerId === sourcePlayerId) {
            await tx.tournamentResult.update({
              where: { id: src.id },
              data: { leaguePlayerId: targetPlayerId }
            });
          } else if (src.partnerPlayerId === sourcePlayerId) {
            await tx.tournamentResult.update({
              where: { id: src.id },
              data: { partnerPlayerId: targetPlayerId }
            });
          }
          reassignedCount += 1;
        } else {
          // KEEP_TARGET (or target has >= points under KEEP_HIGHER_POINTS): discard conflicting source row
          await tx.tournamentResult.delete({ where: { id: src.id } });
        }
      }

      // Preserve user linkage safely under the partial unique index
      // (LeaguePlayer_leagueId_userId_accepted_key)
      if (
        inspection.sourcePlayer.linkStatus === PrismaLeaguePlayerLinkStatus.ACCEPTED &&
        inspection.targetPlayer.linkStatus === PrismaLeaguePlayerLinkStatus.ACCEPTED &&
        inspection.sourcePlayer.userId &&
        inspection.targetPlayer.userId &&
        inspection.sourcePlayer.userId !== inspection.targetPlayer.userId
      ) {
        throw new LeagueValidationError(
          "Cannot merge two canonical players linked to different Rallies accounts. Unlink one first."
        );
      }

      let updatedTarget = inspection.targetPlayer;
      if (!updatedTarget.userId && inspection.sourcePlayer.userId) {
        const preservedUserId = inspection.sourcePlayer.userId;
        const preservedStatus = inspection.sourcePlayer.linkStatus;

        // Clear sourcePlayer link BEFORE assigning to targetPlayer so partial unique index never collides
        await tx.leaguePlayer.update({
          where: { id: sourcePlayerId },
          data: {
            userId: null,
            linkStatus: PrismaLeaguePlayerLinkStatus.UNLINKED
          }
        });

        updatedTarget = await tx.leaguePlayer.update({
          where: { id: targetPlayerId },
          data: {
            userId: preservedUserId,
            linkStatus: preservedStatus
          },
          select: playerSelect
        });

        await tx.leaguePlayerInvite.updateMany({
          where: {
            leaguePlayerId: sourcePlayerId,
            status: PrismaLeaguePlayerInviteStatus.PENDING
          },
          data: {
            leaguePlayerId: targetPlayerId
          }
        });
      }

      await tx.leaguePlayer.delete({
        where: { id: sourcePlayerId }
      });

      return {
        mergedIntoPlayer: toPlayerView(updatedTarget),
        deletedPlayerId: sourcePlayerId,
        reassignedCount,
        resolvedConflictsCount
      };
    });
  }

  public async eventExists(eventId: string): Promise<boolean> {
    const found = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true }
    });
    return Boolean(found);
  }

  public async createStage(
    data: CreateStagePersistenceInput
  ): Promise<TournamentStageView> {
    const created = await this.prisma.tournament.create({
      data: {
        leagueId: data.leagueId,
        seasonId: data.seasonId,
        eventId: data.eventId,
        createdById: data.createdById,
        stageNumber: data.stageNumber,
        name: data.name,
        location: data.location,
        startsAt: data.startsAt,
        status: PrismaTournamentStatus.DRAFT,
        mode: data.mode as PrismaTournamentMode
      },
      select: stageSelect
    });

    return toStageView(created);
  }

  public async findStageById(
    leagueId: string,
    tournamentId: string
  ): Promise<TournamentStageView | null> {
    const found = await this.prisma.tournament.findFirst({
      where: { id: tournamentId, leagueId },
      select: stageSelect
    });
    return found ? toStageView(found) : null;
  }

  public async updateStage(
    leagueId: string,
    tournamentId: string,
    data: UpdateStagePersistenceInput
  ): Promise<TournamentStageView | null> {
    const existing = await this.prisma.tournament.findFirst({
      where: { id: tournamentId, leagueId },
      select: { id: true }
    });
    if (!existing) return null;

    const updated = await this.prisma.tournament.update({
      where: { id: tournamentId },
      data: {
        ...(data.stageNumber !== undefined
          ? { stageNumber: data.stageNumber }
          : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.location !== undefined ? { location: data.location } : {}),
        ...(data.startsAt !== undefined ? { startsAt: data.startsAt } : {}),
        ...(data.status !== undefined
          ? { status: data.status as PrismaTournamentStatus }
          : {}),
        ...(data.mode !== undefined
          ? { mode: data.mode as PrismaTournamentMode }
          : {}),
        ...(data.eventId !== undefined ? { eventId: data.eventId } : {})
      },
      select: stageSelect
    });

    return toStageView(updated);
  }

  public async getStageCategoryEntry(
    leagueId: string,
    tournamentId: string,
    categoryId: string
  ): Promise<StageCategoryEntryDetail | null> {
    const entry = await this.prisma.tournamentCategoryEntry.findFirst({
      where: {
        tournamentId,
        categoryId,
        tournament: { leagueId }
      },
      select: {
        id: true,
        tournamentId: true,
        categoryId: true,
        status: true,
        pointSchemeSnapshot: true,
        results: {
          orderBy: [{ placement: "asc" }, { pointsAwarded: "desc" }],
          select: resultSelect
        }
      }
    });

    if (!entry) return null;

    return {
      id: entry.id,
      tournamentId: entry.tournamentId,
      categoryId: entry.categoryId ?? "",
      status: entry.status as TournamentCategoryEntryStatus,
      pointSchemeSnapshot: parseRules(entry.pointSchemeSnapshot),
      results: entry.results.map(toResultView)
    };
  }

  public async saveStageCategoryResults(params: {
    leagueId: string;
    tournamentId: string;
    categoryId: string;
    status: TournamentCategoryEntryStatus;
    pointSchemeSnapshot: PointSchemeRules;
    publishStage: boolean;
    results: SaveStageResultPersistenceRow[];
  }): Promise<StageCategoryEntryDetail> {
    return this.prisma.$transaction(async (tx) => {
      const entry = await tx.tournamentCategoryEntry.upsert({
        where: {
          tournamentId_categoryId: {
            tournamentId: params.tournamentId,
            categoryId: params.categoryId
          }
        },
        update: {
          status: params.status as PrismaTournamentCategoryEntryStatus,
          pointSchemeSnapshot:
            params.pointSchemeSnapshot as unknown as Prisma.InputJsonValue
        },
        create: {
          tournamentId: params.tournamentId,
          categoryId: params.categoryId,
          status: params.status as PrismaTournamentCategoryEntryStatus,
          pointSchemeSnapshot:
            params.pointSchemeSnapshot as unknown as Prisma.InputJsonValue
        },
        select: { id: true }
      });

      await tx.tournamentResult.deleteMany({
        where: { tournamentCategoryEntryId: entry.id }
      });

      if (params.status === "ACTIVE" && params.results.length > 0) {
        await tx.tournamentResult.createMany({
          data: params.results.map((row) => ({
            tournamentCategoryEntryId: entry.id,
            leaguePlayerId: row.leaguePlayerId,
            partnerPlayerId: row.partnerPlayerId,
            placement: row.placement,
            pointsAwarded: row.pointsAwarded,
            isWalkover: row.isWalkover
          }))
        });
      }

      if (params.publishStage) {
        await tx.tournament.update({
          where: { id: params.tournamentId },
          data: { status: PrismaTournamentStatus.COMPLETED }
        });
      }

      const hydrated = await tx.tournamentCategoryEntry.findUniqueOrThrow({
        where: { id: entry.id },
        select: {
          id: true,
          tournamentId: true,
          categoryId: true,
          status: true,
          pointSchemeSnapshot: true,
          results: {
            orderBy: [{ placement: "asc" }, { pointsAwarded: "desc" }],
            select: resultSelect
          }
        }
      });

      return {
        id: hydrated.id,
        tournamentId: hydrated.tournamentId,
        categoryId: hydrated.categoryId ?? params.categoryId,
        status: hydrated.status as TournamentCategoryEntryStatus,
        pointSchemeSnapshot: parseRules(hydrated.pointSchemeSnapshot),
        results: hydrated.results.map(toResultView)
      };
    });
  }

  public async listSeasonCategoryEntriesForStandings(
    leagueId: string,
    seasonId: string,
    categoryId: string
  ): Promise<{
    stages: TournamentStageView[];
    entries: StageEntryForStandings[];
  }> {
    const stages = await this.prisma.tournament.findMany({
      where: {
        leagueId,
        seasonId,
        status: { not: PrismaTournamentStatus.CANCELLED }
      },
      orderBy: [{ stageNumber: "asc" }, { startsAt: "asc" }],
      select: stageSelect
    });

    const stageIds = stages.map((stage) => stage.id);
    if (stageIds.length === 0) {
      return { stages: [], entries: [] };
    }

    const rawEntries = await this.prisma.tournamentCategoryEntry.findMany({
      where: {
        categoryId,
        tournamentId: { in: stageIds }
      },
      select: {
        id: true,
        tournamentId: true,
        status: true,
        pointSchemeSnapshot: true,
        tournament: {
          select: {
            stageNumber: true,
            name: true,
            startsAt: true,
            status: true
          }
        },
        results: {
          select: resultSelect
        }
      }
    });

    return {
      stages: stages.map(toStageView),
      entries: rawEntries.map((entry) => ({
        tournamentId: entry.tournamentId,
        stageNumber: entry.tournament.stageNumber,
        tournamentName: entry.tournament.name,
        startsAt: entry.tournament.startsAt,
        tournamentStatus: entry.tournament.status as TournamentStatus,
        entryId: entry.id,
        entryStatus: entry.status as TournamentCategoryEntryStatus,
        pointSchemeSnapshot: parseRules(entry.pointSchemeSnapshot),
        results: entry.results.map(toResultView)
      }))
    };
  }

  public async findAcceptedPlayerByUserId(
    leagueId: string,
    userId: string,
    excludePlayerId?: string
  ): Promise<LeaguePlayerView | null> {
    const found = await this.prisma.leaguePlayer.findFirst({
      where: {
        leagueId,
        userId,
        linkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED,
        ...(excludePlayerId ? { id: { not: excludePlayerId } } : {})
      },
      select: playerSelect
    });
    return found ? toPlayerView(found) : null;
  }

  public async findPlayerById(
    leagueId: string,
    playerId: string
  ): Promise<LeaguePlayerView | null> {
    const found = await this.prisma.leaguePlayer.findFirst({
      where: { id: playerId, leagueId },
      select: playerSelect
    });
    return found ? toPlayerView(found) : null;
  }

  public async createPlayerInvite(params: {
    leagueId: string;
    leaguePlayerId: string;
    invitedUserId: string;
    invitedByUserId: string;
    autoAccept?: boolean | undefined;
  }): Promise<{ player: LeaguePlayerView; invite: LeaguePlayerInviteView }> {
    return this.prisma.$transaction(async (tx) => {
      await tx.leaguePlayerInvite.updateMany({
        where: {
          leaguePlayerId: params.leaguePlayerId,
          status: PrismaLeaguePlayerInviteStatus.PENDING
        },
        data: {
          status: PrismaLeaguePlayerInviteStatus.CANCELLED
        }
      });

      const autoAccept = Boolean(params.autoAccept);
      const now = new Date();

      await tx.leaguePlayer.update({
        where: { id: params.leaguePlayerId },
        data: {
          userId: params.invitedUserId,
          linkStatus: autoAccept
            ? PrismaLeaguePlayerLinkStatus.ACCEPTED
            : PrismaLeaguePlayerLinkStatus.PENDING,
          ...(autoAccept ? { showOnProfile: true } : {})
        }
      });

      const invite = await tx.leaguePlayerInvite.create({
        data: {
          leaguePlayerId: params.leaguePlayerId,
          invitedUserId: params.invitedUserId,
          invitedByUserId: params.invitedByUserId,
          status: autoAccept
            ? PrismaLeaguePlayerInviteStatus.ACCEPTED
            : PrismaLeaguePlayerInviteStatus.PENDING,
          ...(autoAccept ? { respondedAt: now } : {})
        },
        select: inviteSelect
      });

      const player = await tx.leaguePlayer.findUniqueOrThrow({
        where: { id: params.leaguePlayerId },
        select: playerSelect
      });

      return {
        player: toPlayerView(player),
        invite: toInviteView(invite)
      };
    });
  }

  public async updateLinkedPlayerProfileVisibility(
    leaguePlayerId: string,
    userId: string,
    showOnProfile: boolean
  ): Promise<LeaguePlayerView | null> {
    const existing = await this.prisma.leaguePlayer.findFirst({
      where: {
        id: leaguePlayerId,
        userId,
        linkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED
      },
      select: { id: true }
    });
    if (!existing) {
      return null;
    }

    const updated = await this.prisma.leaguePlayer.update({
      where: { id: existing.id },
      data: { showOnProfile },
      select: playerSelect
    });

    return toPlayerView(updated);
  }

  public async findPendingInviteIdsByPlayerId(
    leaguePlayerId: string
  ): Promise<string[]> {
    const rows = await this.prisma.leaguePlayerInvite.findMany({
      where: {
        leaguePlayerId,
        status: PrismaLeaguePlayerInviteStatus.PENDING
      },
      select: { id: true }
    });
    return rows.map((row) => row.id);
  }

  public async unlinkPlayer(
    leagueId: string,
    playerId: string
  ): Promise<LeaguePlayerView | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.leaguePlayer.findFirst({
        where: { id: playerId, leagueId },
        select: { id: true }
      });
      if (!existing) return null;

      await tx.leaguePlayerInvite.updateMany({
        where: {
          leaguePlayerId: playerId,
          status: PrismaLeaguePlayerInviteStatus.PENDING
        },
        data: {
          status: PrismaLeaguePlayerInviteStatus.CANCELLED
        }
      });

      const updated = await tx.leaguePlayer.update({
        where: { id: playerId },
        data: {
          userId: null,
          linkStatus: PrismaLeaguePlayerLinkStatus.UNLINKED
        },
        select: playerSelect
      });

      return toPlayerView(updated);
    });
  }

  public async listInvitesForUser(
    userId: string,
    status: "PENDING" | "ALL"
  ): Promise<LeaguePlayerInviteView[]> {
    const rows = await this.prisma.leaguePlayerInvite.findMany({
      where: {
        invitedUserId: userId,
        ...(status === "PENDING"
          ? { status: PrismaLeaguePlayerInviteStatus.PENDING }
          : {})
      },
      orderBy: [{ createdAt: "desc" }],
      select: inviteSelect
    });

    return rows.map(toInviteView);
  }

  public async respondToInvite(
    inviteId: string,
    actorUserId: string,
    action: LeagueInviteResponseAction
  ): Promise<{ invite: LeaguePlayerInviteView; player: LeaguePlayerView }> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.leaguePlayerInvite.findUnique({
        where: { id: inviteId },
        select: {
          id: true,
          leaguePlayerId: true,
          invitedUserId: true,
          status: true,
          leaguePlayer: {
            select: {
              id: true,
              leagueId: true
            }
          }
        }
      });

      if (!existing) {
        throw new LeagueResourceNotFoundError("invite", inviteId);
      }

      if (existing.invitedUserId !== actorUserId) {
        throw new UnauthorizedLeagueActionError(
          "You cannot respond to another user's league invitation."
        );
      }

      if (existing.status !== PrismaLeaguePlayerInviteStatus.PENDING) {
        throw new LeagueValidationError(
          "This invitation has already been responded to."
        );
      }

      const now = new Date();

      if (action === "ACCEPT") {
        const duplicateAccepted = await tx.leaguePlayer.findFirst({
          where: {
            leagueId: existing.leaguePlayer.leagueId,
            userId: actorUserId,
            linkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED,
            id: { not: existing.leaguePlayerId }
          },
          select: {
            id: true,
            displayName: true,
            user: {
              select: {
                profile: { select: { username: true } }
              }
            }
          }
        });

        if (duplicateAccepted) {
          throw new LeaguePlayerAlreadyLinkedError({
            existingPlayerId: duplicateAccepted.id,
            existingPlayerName: duplicateAccepted.displayName,
            username:
              duplicateAccepted.user?.profile?.username ?? actorUserId
          });
        }

        const updatedInvite = await tx.leaguePlayerInvite.update({
          where: { id: inviteId },
          data: {
            status: PrismaLeaguePlayerInviteStatus.ACCEPTED,
            respondedAt: now
          },
          select: inviteSelect
        });

        await tx.leaguePlayerInvite.updateMany({
          where: {
            leaguePlayerId: existing.leaguePlayerId,
            id: { not: inviteId },
            status: PrismaLeaguePlayerInviteStatus.PENDING
          },
          data: {
            status: PrismaLeaguePlayerInviteStatus.CANCELLED
          }
        });

        const updatedPlayer = await tx.leaguePlayer.update({
          where: { id: existing.leaguePlayerId },
          data: {
            userId: actorUserId,
            linkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED
          },
          select: playerSelect
        });

        return {
          invite: toInviteView(updatedInvite),
          player: toPlayerView(updatedPlayer)
        };
      }

      // DECLINE: clear userId on LeaguePlayer while keeping displayName & results intact
      const declinedInvite = await tx.leaguePlayerInvite.update({
        where: { id: inviteId },
        data: {
          status: PrismaLeaguePlayerInviteStatus.DECLINED,
          respondedAt: now
        },
        select: inviteSelect
      });

      const updatedPlayer = await tx.leaguePlayer.update({
        where: { id: existing.leaguePlayerId },
        data: {
          userId: null,
          linkStatus: PrismaLeaguePlayerLinkStatus.DECLINED
        },
        select: playerSelect
      });

      return {
        invite: toInviteView(declinedInvite),
        player: toPlayerView(updatedPlayer)
      };
    });
  }

  public async listAcceptedPlayerLeaguesForUser(
    userId: string
  ): Promise<AcceptedPlayerLeagueRecord[]> {
    const linkedPlayers = await this.prisma.leaguePlayer.findMany({
      where: {
        userId,
        linkStatus: PrismaLeaguePlayerLinkStatus.ACCEPTED
      },
      select: {
        ...playerSelect,
        league: {
          select: {
            id: true,
            slug: true,
            name: true,
            logoUrl: true,
            visibility: true,
            ownerId: true,
            members: {
              select: {
                userId: true,
                role: true
              }
            },
            seasons: {
              orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
              take: 1,
              select: seasonSelect
            }
          }
        }
      }
    });

    const records: AcceptedPlayerLeagueRecord[] = [];

    for (const lp of linkedPlayers) {
      const seasonRecord = lp.league.seasons[0] ?? null;
      const seasonView = seasonRecord ? toSeasonView(seasonRecord) : null;

      let stages: TournamentStageView[] = [];
      const entriesByCategory: Record<string, StageEntryForStandings[]> = {};

      if (seasonView && seasonView.categories.length > 0) {
        const rawStages = await this.prisma.tournament.findMany({
          where: {
            leagueId: lp.league.id,
            seasonId: seasonView.id,
            status: { not: PrismaTournamentStatus.CANCELLED }
          },
          orderBy: [{ stageNumber: "asc" }, { startsAt: "asc" }],
          select: stageSelect
        });

        stages = rawStages.map(toStageView);
        const stageIds = stages.map((s) => s.id);

        if (stageIds.length > 0) {
          const rawEntries = await this.prisma.tournamentCategoryEntry.findMany({
            where: {
              tournamentId: { in: stageIds },
              categoryId: { in: seasonView.categories.map((c) => c.id) }
            },
            select: {
              id: true,
              tournamentId: true,
              categoryId: true,
              status: true,
              pointSchemeSnapshot: true,
              tournament: {
                select: {
                  stageNumber: true,
                  name: true,
                  startsAt: true,
                  status: true
                }
              },
              results: {
                select: resultSelect
              }
            }
          });

          for (const entry of rawEntries) {
            if (!entry.categoryId) continue;
            const list = entriesByCategory[entry.categoryId] ?? [];
            list.push({
              tournamentId: entry.tournamentId,
              stageNumber: entry.tournament.stageNumber,
              tournamentName: entry.tournament.name,
              startsAt: entry.tournament.startsAt,
              tournamentStatus: entry.tournament.status as TournamentStatus,
              entryId: entry.id,
              entryStatus: entry.status as TournamentCategoryEntryStatus,
              pointSchemeSnapshot: parseRules(entry.pointSchemeSnapshot),
              results: entry.results.map(toResultView)
            });
            entriesByCategory[entry.categoryId] = list;
          }
        }
      }

      records.push({
        leaguePlayer: toPlayerView(lp),
        league: {
          id: lp.league.id,
          slug: lp.league.slug,
          name: lp.league.name,
          logoUrl: lp.league.logoUrl,
          visibility: lp.league.visibility as LeagueVisibility,
          ownerId: lp.league.ownerId,
          managerUserIds: lp.league.members
            .filter(
              (m) =>
                m.role === PrismaLeagueMemberRole.OWNER ||
                m.role === PrismaLeagueMemberRole.ADMIN
            )
            .map((m) => m.userId)
        },
        season: seasonView,
        stages,
        entriesByCategory
      });
    }

    return records;
  }

  public async deleteLeague(leagueId: string): Promise<boolean> {
    const result = await this.prisma.league.deleteMany({
      where: { id: leagueId }
    });
    return result.count > 0;
  }

  public async deleteSeason(leagueId: string, seasonId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await tx.tournament.deleteMany({
        where: { leagueId, seasonId }
      });
      const result = await tx.leagueSeason.deleteMany({
        where: { id: seasonId, leagueId }
      });
      return result.count > 0;
    });
  }

  public async deleteStage(
    leagueId: string,
    tournamentId: string
  ): Promise<boolean> {
    const result = await this.prisma.tournament.deleteMany({
      where: { id: tournamentId, leagueId }
    });
    return result.count > 0;
  }

  public async deletePlayer(
    leagueId: string,
    playerId: string
  ): Promise<boolean> {
    const result = await this.prisma.leaguePlayer.deleteMany({
      where: { id: playerId, leagueId }
    });
    return result.count > 0;
  }
}
