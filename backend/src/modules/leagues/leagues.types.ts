import { AppError } from "../../shared/errors/app-error.js";

export const LEAGUE_MONTHLY_COIN_COST = 300;
export const TOURNAMENT_CREATE_COIN_COST = 100;
export const LEAGUE_BILLING_PERIOD_DAYS = 30;

export const LEAGUE_VISIBILITIES = ["PUBLIC", "PRIVATE"] as const;
export type LeagueVisibility = (typeof LEAGUE_VISIBILITIES)[number];

export const LEAGUE_BILLING_STATUSES = ["ACTIVE", "EXPIRED"] as const;
export type LeagueBillingStatus = (typeof LEAGUE_BILLING_STATUSES)[number];

export const LEAGUE_MEMBER_ROLES = ["OWNER", "ADMIN"] as const;
export type LeagueMemberRole = (typeof LEAGUE_MEMBER_ROLES)[number];

export const LEAGUE_PLAYER_GENDERS = ["M", "F"] as const;
export type LeaguePlayerGender = (typeof LEAGUE_PLAYER_GENDERS)[number];

export const LEAGUE_PLAYER_LINK_STATUSES = [
  "UNLINKED",
  "PENDING",
  "ACCEPTED",
  "DECLINED"
] as const;
export type LeaguePlayerLinkStatus =
  (typeof LEAGUE_PLAYER_LINK_STATUSES)[number];

export const LEAGUE_PLAYER_INVITE_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
  "CANCELLED"
] as const;
export type LeaguePlayerInviteStatus =
  (typeof LEAGUE_PLAYER_INVITE_STATUSES)[number];

export const LEAGUE_INVITE_RESPONSE_ACTIONS = ["ACCEPT", "DECLINE"] as const;
export type LeagueInviteResponseAction =
  (typeof LEAGUE_INVITE_RESPONSE_ACTIONS)[number];

export interface LeagueProfilesLookup {
  resolveProfileIdentityByUsername(username: string): Promise<{
    userId: string;
    username: string;
    fullName: string | null;
    avatarUrl: string | null;
    autoImportTournamentResults?: boolean | undefined;
  } | null>;
  resolveVisibleProfileOwnerByUsername(
    username: string,
    requester?: {
      userId?: string | undefined;
      role?: "USER" | "PLATFORM_ADMIN" | undefined;
    }
  ): Promise<{ userId: string; username: string }>;
}

export const TOURNAMENT_STATUSES = [
  "DRAFT",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "ARCHIVED"
] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export const TOURNAMENT_MODES = ["MANUAL_RESULTS", "MANAGED_BRACKET"] as const;
export type TournamentMode = (typeof TOURNAMENT_MODES)[number];

export const TOURNAMENT_CATEGORY_ENTRY_STATUSES = [
  "ACTIVE",
  "CANCELLED_NO_QUORUM"
] as const;
export type TournamentCategoryEntryStatus =
  (typeof TOURNAMENT_CATEGORY_ENTRY_STATUSES)[number];

export const LEAGUE_MATCH_FORMATS = ["SINGLES", "DOUBLES"] as const;
export type LeagueMatchFormat = (typeof LEAGUE_MATCH_FORMATS)[number];

export const MERGE_CONFLICT_RESOLUTIONS = [
  "KEEP_HIGHER_POINTS",
  "KEEP_TARGET"
] as const;
export type MergeConflictResolution =
  (typeof MERGE_CONFLICT_RESOLUTIONS)[number];

export type PointSchemeRules = {
  placements: Record<string, number>;
  participation: number;
};

export const DEFAULT_POINT_SCHEME_RULES: PointSchemeRules = {
  placements: {
    "1": 150,
    "2": 105,
    "3": 50,
    "5": 30
  },
  participation: 10
};

export type LeagueMemberView = {
  id: string;
  leagueId: string;
  userId: string;
  username: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  role: LeagueMemberRole;
  createdAt: Date;
  updatedAt: Date;
};

export type LeagueCategoryView = {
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

export type LeagueSeasonView = {
  id: string;
  leagueId: string;
  name: string;
  isActive: boolean;
  categories: LeagueCategoryView[];
  createdAt: Date;
  updatedAt: Date;
};

export type LeaguePointSchemeView = {
  id: string;
  leagueId: string;
  name: string;
  isDefault: boolean;
  rules: PointSchemeRules;
  createdAt: Date;
  updatedAt: Date;
};

export type LeaguePlayerView = {
  id: string;
  leagueId: string;
  displayName: string;
  normalizedName: string;
  clubName: string | null;
  affiliation: string | null;
  countryCode: string | null;
  birthDate: string | null;
  gender: LeaguePlayerGender | null;
  rating: number | null;
  userId: string | null;
  linkStatus: LeaguePlayerLinkStatus;
  linkedUsername: string | null;
  linkedFullName: string | null;
  linkedAvatarUrl: string | null;
  pendingInviteId: string | null;
  showOnProfile?: boolean | undefined;
  createdAt: Date;
  updatedAt: Date;
};

export type LeaguePlayerInviteView = {
  id: string;
  leagueId: string;
  leagueSlug: string;
  leagueName: string;
  leagueLogoUrl: string | null;
  leaguePlayerId: string;
  playerDisplayName: string;
  playerClubName: string | null;
  invitedUserId: string;
  invitedUsername: string | null;
  invitedByUserId: string;
  invitedByName: string | null;
  status: LeaguePlayerInviteStatus;
  respondedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProfileLeaguePodiumView = {
  tournamentId: string;
  stageNumber: number | null;
  stageName: string;
  startsAt: Date;
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  matchFormat: LeagueMatchFormat;
  placement: number;
  pointsAwarded: number;
  partnerDisplayName: string | null;
};

export type ProfileLeagueStandingCardView = {
  leagueId: string;
  leagueSlug: string;
  leagueName: string;
  leagueLogoUrl: string | null;
  seasonId: string;
  seasonName: string;
  leaguePlayerId: string;
  playerDisplayName: string;
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  matchFormat: LeagueMatchFormat;
  awardsYearEndPrizes: boolean;
  rank: number;
  isTied: boolean;
  totalPoints: number;
  stagesAttended: number;
  partnerNames: string[];
  recentPodiums: ProfileLeaguePodiumView[];
  showOnProfile: boolean;
};

export type ProfileLeagueRankingsResponse = {
  username: string;
  canManageVisibility: boolean;
  items: ProfileLeagueStandingCardView[];
};

export type AcceptedPlayerLeagueRecord = {
  leaguePlayer: LeaguePlayerView;
  league: {
    id: string;
    slug: string;
    name: string;
    logoUrl: string | null;
    visibility: LeagueVisibility;
    ownerId: string;
    managerUserIds: string[];
  };
  season: LeagueSeasonView | null;
  stages: TournamentStageView[];
  entriesByCategory: Record<string, StageEntryForStandings[]>;
};

export type LeaguePlayerWithHints = LeaguePlayerView & {
  potentialDuplicates: Array<{
    id: string;
    displayName: string;
    clubName: string | null;
  }>;
};

export type TournamentCategoryEntrySummary = {
  id: string;
  tournamentId: string;
  categoryId: string;
  status: TournamentCategoryEntryStatus;
  pointSchemeSnapshot: PointSchemeRules;
  resultsCount: number;
  updatedAt: Date;
};

export type TournamentStageView = {
  id: string;
  leagueId: string | null;
  seasonId: string | null;
  eventId: string | null;
  createdById: string;
  stageNumber: number | null;
  name: string;
  location: string | null;
  startsAt: Date;
  status: TournamentStatus;
  mode: TournamentMode;
  categoryEntries: TournamentCategoryEntrySummary[];
  createdAt: Date;
  updatedAt: Date;
};

export type TournamentResultView = {
  id: string;
  tournamentCategoryEntryId: string;
  leaguePlayerId: string;
  leaguePlayerName: string;
  leaguePlayerClubName: string | null;
  leaguePlayerLinkedUserId?: string | null;
  leaguePlayerAvatarUrl?: string | null;
  partnerPlayerId: string | null;
  partnerPlayerName: string | null;
  partnerPlayerClubName: string | null;
  partnerLinkedUserId?: string | null;
  partnerAvatarUrl?: string | null;
  placement: number;
  pointsAwarded: number;
  isWalkover: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type StageCategoryEntryDetail = {
  id: string;
  tournamentId: string;
  categoryId: string;
  status: TournamentCategoryEntryStatus;
  pointSchemeSnapshot: PointSchemeRules;
  results: TournamentResultView[];
};

export type LeagueSummary = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  ownerId: string;
  visibility: LeagueVisibility;
  monthlyCoinCost: number;
  billingStatus: LeagueBillingStatus;
  billingExpiresAt: Date | null;
  seasonsCount: number;
  stagesCount: number;
  playersCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type LeagueDetail = {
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
  canManage: boolean;
  seasons: LeagueSeasonView[];
  pointSchemes: LeaguePointSchemeView[];
  stages: TournamentStageView[];
  members: LeagueMemberView[];
  playersCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type StandingsStageColumn = {
  tournamentId: string;
  stageNumber: number | null;
  name: string;
  startsAt: Date;
  status: TournamentStatus;
  entryStatus: TournamentCategoryEntryStatus | null;
};

export type StandingsStageCell = {
  tournamentId: string;
  stageNumber: number | null;
  stageName: string;
  placement: number;
  pointsAwarded: number;
  partnerPlayerId: string | null;
  partnerDisplayName: string | null;
};

export type PodiumEntryView = {
  playerId: string;
  displayName: string;
  clubName: string | null;
  linkedUserId?: string | null;
  avatarUrl?: string | null;
  partnerPlayerId: string | null;
  partnerDisplayName: string | null;
  partnerClubName: string | null;
  partnerLinkedUserId?: string | null;
  partnerAvatarUrl?: string | null;
  partnerNames: string[];
  placement: number;
  points: number;
};

export type PodiumGroupView = {
  rank: 1 | 2 | 3;
  entries: PodiumEntryView[];
};

export type StandingsRowView = {
  rank: number;
  isTied: boolean;
  playerId: string;
  displayName: string;
  clubName: string | null;
  linkedUserId?: string | null;
  avatarUrl?: string | null;
  partnerPlayerId: string | null;
  partnerDisplayName: string | null;
  partnerClubName: string | null;
  partnerLinkedUserId?: string | null;
  partnerAvatarUrl?: string | null;
  partnerNames: string[];
  totalPoints: number;
  highestStagePoints: number;
  firstPlaceCount: number;
  stagesAttended: number;
  matchesSearch: boolean;
  stageBreakdown: StandingsStageCell[];
};

export type StandingsResponse = {
  leagueId: string;
  leagueSlug: string;
  seasonId: string | null;
  seasonName: string | null;
  category: LeagueCategoryView | null;
  viewMode: "SEASON" | "STAGE";
  tournamentId: string | null;
  entryStatus: TournamentCategoryEntryStatus | null;
  stages: StandingsStageColumn[];
  podium: PodiumGroupView[];
  rows: StandingsRowView[];
};

export type MergeConflictItem = {
  tournamentCategoryEntryId: string;
  tournamentId: string;
  tournamentName: string;
  stageNumber: number | null;
  categoryId: string;
  categoryName: string;
  sourcePlacement: number;
  sourcePoints: number;
  targetPlacement: number;
  targetPoints: number;
  sourceRole: "PRIMARY" | "PARTNER";
  targetRole: "PRIMARY" | "PARTNER";
};

export type MergePreviewResponse = {
  sourcePlayer: LeaguePlayerView;
  targetPlayer: LeaguePlayerView;
  sourceResultCount: number;
  targetResultCount: number;
  conflicts: MergeConflictItem[];
};

export type MergeResultResponse = {
  mergedIntoPlayer: LeaguePlayerView;
  deletedPlayerId: string;
  reassignedCount: number;
  resolvedConflictsCount: number;
};

export type CreateLeaguePersistenceInput = {
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  visibility: LeagueVisibility;
  monthlyCoinCost: number;
  billingStatus: LeagueBillingStatus;
  lastBilledAt: Date;
  billingExpiresAt: Date;
  billingCycleKey: string;
  initialSeasonName: string;
  defaultPointSchemeName: string;
  defaultPointSchemeRules: PointSchemeRules;
};

export type UpdateLeaguePersistenceInput = {
  name?: string | undefined;
  description?: string | null | undefined;
  logoUrl?: string | null | undefined;
  visibility?: LeagueVisibility | undefined;
};

export type CreateSeasonInput = {
  name: string;
  isActive: boolean;
};

export type UpdateSeasonInput = {
  name?: string | undefined;
  isActive?: boolean | undefined;
};

export type CreateCategoryInput = {
  code: string;
  name: string;
  description: string | null;
  displayOrder: number;
  awardsYearEndPrizes: boolean;
  matchFormat: LeagueMatchFormat;
};

export type UpdateCategoryInput = {
  code?: string | undefined;
  name?: string | undefined;
  description?: string | null | undefined;
  displayOrder?: number | undefined;
  awardsYearEndPrizes?: boolean | undefined;
  matchFormat?: LeagueMatchFormat | undefined;
};

export type CreatePointSchemeInput = {
  name: string;
  isDefault: boolean;
  rules: PointSchemeRules;
};

export type UpdatePointSchemeInput = {
  name?: string | undefined;
  isDefault?: boolean | undefined;
  rules?: PointSchemeRules | undefined;
};

export type CreatePlayerPersistenceInput = {
  displayName: string;
  normalizedName: string;
  clubName: string | null;
  affiliation: string | null;
  countryCode: string | null;
  birthDate: Date | null;
  gender: LeaguePlayerGender | null;
  rating: number | null;
};

export type UpdatePlayerPersistenceInput = {
  displayName?: string | undefined;
  normalizedName?: string | undefined;
  clubName?: string | null | undefined;
  affiliation?: string | null | undefined;
  countryCode?: string | null | undefined;
  birthDate?: Date | null | undefined;
  gender?: LeaguePlayerGender | null | undefined;
  rating?: number | null | undefined;
};

export type CreateStagePersistenceInput = {
  leagueId: string;
  seasonId: string;
  eventId: string | null;
  createdById: string;
  stageNumber: number | null;
  name: string;
  location: string | null;
  startsAt: Date;
  mode: TournamentMode;
};

export type UpdateStagePersistenceInput = {
  stageNumber?: number | null | undefined;
  name?: string | undefined;
  location?: string | null | undefined;
  startsAt?: Date | undefined;
  status?: TournamentStatus | undefined;
  mode?: TournamentMode | undefined;
  eventId?: string | null | undefined;
};

export type SaveStageResultPersistenceRow = {
  leaguePlayerId: string;
  partnerPlayerId: string | null;
  placement: number;
  pointsAwarded: number;
  isWalkover: boolean;
};

export type StageEntryForStandings = {
  tournamentId: string;
  stageNumber: number | null;
  tournamentName: string;
  startsAt: Date;
  tournamentStatus: TournamentStatus;
  entryId: string;
  entryStatus: TournamentCategoryEntryStatus;
  pointSchemeSnapshot: PointSchemeRules;
  results: TournamentResultView[];
};

export interface LeaguesRepository {
  createLeague(
    ownerId: string,
    data: CreateLeaguePersistenceInput
  ): Promise<LeagueDetail>;
  findLeagueBySlugOrId(slugOrId: string): Promise<LeagueDetail | null>;
  searchPublicLeagues(filters: {
    name?: string | undefined;
    page: number;
    limit: number;
  }): Promise<{
    items: LeagueSummary[];
    page: number;
    limit: number;
    total: number;
  }>;
  listManagedLeagues(userId: string): Promise<LeagueSummary[]>;
  updateLeague(
    leagueId: string,
    data: UpdateLeaguePersistenceInput
  ): Promise<LeagueDetail>;
  renewLeagueBilling(
    leagueId: string,
    params: {
      lastBilledAt: Date;
      billingExpiresAt: Date;
      billingCycleKey: string;
    }
  ): Promise<LeagueDetail>;
  findUserByIdentifier(input: {
    userId?: string | undefined;
    username?: string | undefined;
  }): Promise<{ id: string } | null>;
  upsertLeagueMember(
    leagueId: string,
    userId: string,
    role: LeagueMemberRole
  ): Promise<LeagueMemberView>;
  removeLeagueMember(leagueId: string, userId: string): Promise<boolean>;
  createSeason(
    leagueId: string,
    data: CreateSeasonInput
  ): Promise<LeagueSeasonView>;
  updateSeason(
    leagueId: string,
    seasonId: string,
    data: UpdateSeasonInput
  ): Promise<LeagueSeasonView | null>;
  findSeasonById(
    leagueId: string,
    seasonId: string
  ): Promise<LeagueSeasonView | null>;
  createCategory(
    seasonId: string,
    data: CreateCategoryInput
  ): Promise<LeagueCategoryView>;
  updateCategory(
    leagueId: string,
    seasonId: string,
    categoryId: string,
    data: UpdateCategoryInput
  ): Promise<LeagueCategoryView | null>;
  deleteCategory(
    leagueId: string,
    seasonId: string,
    categoryId: string
  ): Promise<boolean>;
  findCategoryById(
    leagueId: string,
    categoryId: string
  ): Promise<LeagueCategoryView | null>;
  createPointScheme(
    leagueId: string,
    data: CreatePointSchemeInput
  ): Promise<LeaguePointSchemeView>;
  updatePointScheme(
    leagueId: string,
    schemeId: string,
    data: UpdatePointSchemeInput
  ): Promise<LeaguePointSchemeView | null>;
  listPlayers(
    leagueId: string,
    search?: string
  ): Promise<LeaguePlayerView[]>;
  findPlayersByIds(
    leagueId: string,
    playerIds: string[]
  ): Promise<LeaguePlayerView[]>;
  createPlayer(
    leagueId: string,
    data: CreatePlayerPersistenceInput
  ): Promise<LeaguePlayerView>;
  updatePlayer(
    leagueId: string,
    playerId: string,
    data: UpdatePlayerPersistenceInput
  ): Promise<LeaguePlayerView | null>;
  getMergePreview(
    leagueId: string,
    sourcePlayerId: string,
    targetPlayerId: string
  ): Promise<MergePreviewResponse | null>;
  mergePlayers(
    leagueId: string,
    sourcePlayerId: string,
    targetPlayerId: string,
    conflictResolution: MergeConflictResolution
  ): Promise<MergeResultResponse | null>;
  eventExists(eventId: string): Promise<boolean>;
  createStage(data: CreateStagePersistenceInput): Promise<TournamentStageView>;
  findStageById(
    leagueId: string,
    tournamentId: string
  ): Promise<TournamentStageView | null>;
  updateStage(
    leagueId: string,
    tournamentId: string,
    data: UpdateStagePersistenceInput
  ): Promise<TournamentStageView | null>;
  getStageCategoryEntry(
    leagueId: string,
    tournamentId: string,
    categoryId: string
  ): Promise<StageCategoryEntryDetail | null>;
  saveStageCategoryResults(params: {
    leagueId: string;
    tournamentId: string;
    categoryId: string;
    status: TournamentCategoryEntryStatus;
    pointSchemeSnapshot: PointSchemeRules;
    publishStage: boolean;
    results: SaveStageResultPersistenceRow[];
  }): Promise<StageCategoryEntryDetail>;
  listSeasonCategoryEntriesForStandings(
    leagueId: string,
    seasonId: string,
    categoryId: string
  ): Promise<{
    stages: TournamentStageView[];
    entries: StageEntryForStandings[];
  }>;
  findAcceptedPlayerByUserId(
    leagueId: string,
    userId: string,
    excludePlayerId?: string
  ): Promise<LeaguePlayerView | null>;
  findPlayerById(
    leagueId: string,
    playerId: string
  ): Promise<LeaguePlayerView | null>;
  createPlayerInvite(params: {
    leagueId: string;
    leaguePlayerId: string;
    invitedUserId: string;
    invitedByUserId: string;
    autoAccept?: boolean | undefined;
  }): Promise<{ player: LeaguePlayerView; invite: LeaguePlayerInviteView }>;
  findPendingInviteIdsByPlayerId?(leaguePlayerId: string): Promise<string[]>;
  updateLinkedPlayerProfileVisibility?(
    leaguePlayerId: string,
    userId: string,
    showOnProfile: boolean
  ): Promise<LeaguePlayerView | null>;
  unlinkPlayer(
    leagueId: string,
    playerId: string
  ): Promise<LeaguePlayerView | null>;
  listInvitesForUser(
    userId: string,
    status: "PENDING" | "ALL"
  ): Promise<LeaguePlayerInviteView[]>;
  respondToInvite(
    inviteId: string,
    actorUserId: string,
    action: LeagueInviteResponseAction
  ): Promise<{ invite: LeaguePlayerInviteView; player: LeaguePlayerView }>;
  listAcceptedPlayerLeaguesForUser(
    userId: string
  ): Promise<AcceptedPlayerLeagueRecord[]>;
  deleteLeague(leagueId: string): Promise<boolean>;
  deleteSeason(leagueId: string, seasonId: string): Promise<boolean>;
  deleteStage(leagueId: string, tournamentId: string): Promise<boolean>;
  deletePlayer(leagueId: string, playerId: string): Promise<boolean>;
}

export class LeaguePlayerLinkedDeleteError extends AppError {
  public constructor(playerId: string) {
    super({
      code: "LEAGUE_PLAYER_LINKED_DELETE_FORBIDDEN",
      messageKey: "errors.leagues.player_linked_delete_forbidden",
      statusCode: 409,
      details: { playerId }
    });
    this.name = "LeaguePlayerLinkedDeleteError";
  }
}

export class LeaguePlayerAlreadyLinkedError extends AppError {
  public constructor(params: {
    existingPlayerId: string;
    existingPlayerName: string;
    username: string;
  }) {
    super({
      code: "LEAGUE_PLAYER_USER_ALREADY_LINKED",
      messageKey: "errors.leagues.player_user_already_linked",
      statusCode: 409,
      details: params
    });
    this.name = "LeaguePlayerAlreadyLinkedError";
  }
}

export class LeagueNotFoundError extends AppError {
  public constructor(identifier: string) {
    super({
      code: "LEAGUE_NOT_FOUND",
      messageKey: "errors.leagues.not_found",
      statusCode: 404,
      details: { identifier }
    });
    this.name = "LeagueNotFoundError";
  }
}

export class LeagueResourceNotFoundError extends AppError {
  public constructor(resource: string, identifier: string) {
    super({
      code: "LEAGUE_RESOURCE_NOT_FOUND",
      messageKey: "errors.leagues.resource_not_found",
      statusCode: 404,
      details: { resource, identifier }
    });
    this.name = "LeagueResourceNotFoundError";
  }
}

export class UnauthorizedLeagueActionError extends AppError {
  public constructor(message = "You do not have permission to manage this league.") {
    super({
      code: "LEAGUE_FORBIDDEN",
      messageKey: "errors.leagues.forbidden",
      statusCode: 403,
      details: { reason: message }
    });
    this.name = "UnauthorizedLeagueActionError";
  }
}

export class LeagueValidationError extends AppError {
  public constructor(message: string, details?: Record<string, unknown>) {
    super({
      code: "LEAGUE_VALIDATION_ERROR",
      messageKey: "errors.leagues.validation_error",
      statusCode: 400,
      details: { message, ...(details ?? {}) }
    });
    this.name = "LeagueValidationError";
  }
}
