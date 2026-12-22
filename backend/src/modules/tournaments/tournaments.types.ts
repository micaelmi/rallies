import { AppError } from "../../shared/errors/app-error.js";
import type {
  LeagueMatchFormat,
  LeaguePlayerLinkStatus,
  LeagueVisibility,
  PointSchemeRules,
  TournamentMode,
  TournamentStatus
} from "../leagues/leagues.types.js";
import type {
  GroupDraftCreateSpec,
  MatchDraftCreateSpec,
  PlacementPreviewItem,
  StageSetRules,
  TournamentBracketEntryRecord,
  TournamentEngineStatus,
  TournamentFormat,
  TournamentGroupView,
  TournamentMatchView,
  TournamentParticipantView,
  TournamentSeedingMode,
  UpdateMatchScorePersistenceInput
} from "../leagues/leagues.tournaments.types.js";

export const STANDALONE_TOURNAMENT_CREATE_COIN_COST = 150;
export const STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES = 3;
export const STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST = 25;
export const STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS = 7;

export type TournamentRequester = {
  userId?: string | undefined;
  role?: "USER" | "PLATFORM_ADMIN" | undefined;
};

export type StandaloneCategorySummary = {
  id: string;
  tournamentId: string;
  code: string;
  name: string;
  matchFormat: LeagueMatchFormat;
  displayOrder: number;
  format: TournamentFormat | null;
  engineStatus: TournamentEngineStatus;
  participantsCount: number;
  publishedAt: Date | null;
  updatedAt: Date;
};

export type StandaloneTournamentSummary = {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  imageUrl: string | null;
  startsAt: Date;
  endsAt: Date | null;
  status: TournamentStatus;
  mode: TournamentMode;
  visibility: LeagueVisibility;
  createdById: string;
  categoriesCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type StandaloneTournamentDetail = StandaloneTournamentSummary & {
  canManage: boolean;
  categories: StandaloneCategorySummary[];
};

export type StandaloneBracketEntryRecord = Omit<
  TournamentBracketEntryRecord,
  "categoryId" | "leagueId"
> & {
  customCategoryName: string;
  customCategoryCode: string;
  matchFormat: LeagueMatchFormat;
  displayOrder: number;
};

export type StandaloneBracketResponse = {
  tournament: StandaloneTournamentSummary;
  category: StandaloneCategorySummary;
  canManage: boolean;
  config: {
    entryId: string;
    format: TournamentFormat | null;
    seedingMode: TournamentSeedingMode;
    hasThirdPlaceMatch: boolean;
    playersPerGroup: number | null;
    advancingPerGroup: number | null;
    stageSetRules: StageSetRules;
    pointSchemeSnapshot: PointSchemeRules;
    engineStatus: TournamentEngineStatus;
    publishedAt: Date | null;
  };
  participants: TournamentParticipantView[];
  groups: TournamentGroupView[];
  knockoutMatches: TournamentMatchView[];
  thirdPlaceMatch: TournamentMatchView | null;
  isKnockoutProjected: boolean;
  allGroupMatchesCompleted: boolean;
  hasUnresolvedGroupTies: boolean;
  readyToPublish: boolean;
  placementPreview: PlacementPreviewItem[];
};

export type StandaloneParticipantInputItem = {
  displayName: string;
  clubName?: string | null | undefined;
  username?: string | null | undefined;
  partnerDisplayName?: string | null | undefined;
  partnerClubName?: string | null | undefined;
  partnerUsername?: string | null | undefined;
  seedNumber?: number | null | undefined;
};

export type StandaloneParticipantPersistenceItem = {
  displayName: string;
  clubName: string | null;
  userId: string | null;
  linkStatus: LeaguePlayerLinkStatus;
  partnerDisplayName: string | null;
  partnerClubName: string | null;
  partnerUserId: string | null;
  partnerLinkStatus: LeaguePlayerLinkStatus;
  seedNumber: number | null;
};

export type CreatedStandaloneParticipantRecord = {
  id: string;
  displayName: string;
  userId: string | null;
  linkStatus: LeaguePlayerLinkStatus;
  partnerDisplayName: string | null;
  partnerUserId: string | null;
  partnerLinkStatus: LeaguePlayerLinkStatus;
};

export type ProfileStandaloneTournamentResultView = {
  participantId: string;
  tournamentId: string;
  tournamentName: string;
  location: string | null;
  startsAt: Date;
  tournamentStatus: TournamentStatus;
  categoryId: string;
  categoryName: string;
  categoryCode: string;
  matchFormat: LeagueMatchFormat;
  playerDisplayName: string;
  partnerDisplayName: string | null;
  finalPlacement: number | null;
  engineStatus: TournamentEngineStatus;
  showOnProfile: boolean;
};

export type ProfileStandaloneTournamentResultsResponse = {
  username: string;
  canManageVisibility: boolean;
  items: ProfileStandaloneTournamentResultView[];
};

export type AcceptedStandaloneResultRecord = {
  participantId: string;
  tournamentId: string;
  tournamentName: string;
  location: string | null;
  startsAt: Date;
  tournamentStatus: TournamentStatus;
  tournamentVisibility: LeagueVisibility;
  tournamentCreatedById: string;
  categoryId: string;
  categoryName: string;
  categoryCode: string;
  matchFormat: LeagueMatchFormat;
  playerDisplayName: string;
  partnerDisplayName: string | null;
  finalPlacement: number | null;
  engineStatus: TournamentEngineStatus;
  showOnProfile: boolean;
};

export interface TournamentProfilesLookup {
  resolveProfileIdentityByUsername(username: string): Promise<{
    userId: string;
    username: string;
    fullName: string | null;
    avatarUrl: string | null;
    autoImportTournamentResults?: boolean | undefined;
  } | null>;
  resolveVisibleProfileOwnerByUsername(
    username: string,
    requester?: TournamentRequester
  ): Promise<{
    userId: string;
    username: string;
  }>;
}

export interface StandaloneTournamentsRepository {
  hasManager?(tournamentId: string, userId: string): Promise<boolean>;
  searchPublic(filters: {
    name?: string | undefined;
    status?: TournamentStatus | undefined;
    page: number;
    limit: number;
  }): Promise<{
    items: StandaloneTournamentSummary[];
    page: number;
    limit: number;
    total: number;
  }>;
  listMine(userId: string): Promise<StandaloneTournamentSummary[]>;
  findDetailById(tournamentId: string): Promise<StandaloneTournamentDetail | null>;
  create(params: {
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
  }): Promise<StandaloneTournamentDetail>;
  update(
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
  ): Promise<StandaloneTournamentDetail | null>;
  delete(tournamentId: string): Promise<boolean>;
  createCategory(
    tournamentId: string,
    data: {
      name: string;
      code: string;
      matchFormat: LeagueMatchFormat;
      displayOrder: number;
    }
  ): Promise<StandaloneCategorySummary>;
  updateCategory(
    tournamentId: string,
    entryId: string,
    data: {
      name?: string | undefined;
      code?: string | undefined;
      matchFormat?: LeagueMatchFormat | undefined;
      displayOrder?: number | undefined;
    }
  ): Promise<StandaloneCategorySummary | null>;
  deleteCategory(tournamentId: string, entryId: string): Promise<boolean>;
  getCategoryEntry(
    tournamentId: string,
    entryId: string
  ): Promise<StandaloneBracketEntryRecord | null>;
  saveConfig(
    entryId: string,
    input: {
      format: TournamentFormat;
      seedingMode: TournamentSeedingMode;
      hasThirdPlaceMatch: boolean;
      playersPerGroup: number | null;
      advancingPerGroup: number | null;
      stageSetRules: StageSetRules;
    }
  ): Promise<void>;
  replaceParticipants(
    entryId: string,
    participants: StandaloneParticipantPersistenceItem[]
  ): Promise<CreatedStandaloneParticipantRecord[]>;
  updateParticipant?(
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
  ): Promise<boolean>;
  updateMatchSchedule?(
    entryId: string,
    matchId: string,
    tableNumber: string | null,
    matchTime: string | null
  ): Promise<void>;
  listAcceptedProfileResults?(
    userId: string
  ): Promise<AcceptedStandaloneResultRecord[]>;
  updateParticipantProfileVisibility?(
    participantId: string,
    userId: string,
    showOnProfile: boolean
  ): Promise<{ participantId: string; showOnProfile: boolean } | null>;
  respondToParticipantLinkInvite?(
    participantId: string,
    userId: string,
    action: "ACCEPT" | "DECLINE"
  ): Promise<{
    participantId: string;
    role: "PRIMARY" | "PARTNER";
    linkStatus: LeaguePlayerLinkStatus;
  } | null>;
  saveGeneratedDraw(params: {
    entryId: string;
    engineStatus: TournamentEngineStatus;
    groups: GroupDraftCreateSpec[];
    matches: MatchDraftCreateSpec[];
  }): Promise<void>;
  saveKnockoutStageMatches(params: {
    entryId: string;
    engineStatus: TournamentEngineStatus;
    matches: MatchDraftCreateSpec[];
  }): Promise<void>;
  updateGroupTiebreaks(
    entryId: string,
    groupId: string,
    orderedParticipantIds: string[]
  ): Promise<void>;
  applyMatchScoreAndProgression(params: {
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
  }): Promise<void>;
  attachScoreboardSession(
    entryId: string,
    matchId: string,
    scoreboardSessionId: string
  ): Promise<void>;
  completeCategoryPlacements(params: {
    tournamentId: string;
    entryId: string;
    participantPlacements: Array<{ participantId: string; finalPlacement: number }>;
  }): Promise<void>;
}

export class StandaloneTournamentNotFoundError extends AppError {
  public constructor(id: string) {
    super({
      code: "TOURNAMENT_NOT_FOUND",
      messageKey: "errors.tournaments.not_found",
      statusCode: 404,
      details: { id }
    });
    this.name = "StandaloneTournamentNotFoundError";
  }
}

export class StandaloneTournamentResourceNotFoundError extends AppError {
  public constructor(resource: string, id: string) {
    super({
      code: "TOURNAMENT_RESOURCE_NOT_FOUND",
      messageKey: "errors.tournaments.resource_not_found",
      statusCode: 404,
      details: { resource, id }
    });
    this.name = "StandaloneTournamentResourceNotFoundError";
  }
}

export class UnauthorizedTournamentActionError extends AppError {
  public constructor(
    message = "You do not have permission to manage this tournament."
  ) {
    super({
      code: "TOURNAMENT_FORBIDDEN",
      messageKey: "errors.tournaments.forbidden",
      statusCode: 403,
      details: { reason: message }
    });
    this.name = "UnauthorizedTournamentActionError";
  }
}

export class TournamentValidationError extends AppError {
  public constructor(message: string, details?: Record<string, unknown>) {
    super({
      code: "TOURNAMENT_VALIDATION_ERROR",
      messageKey: "errors.tournaments.validation_error",
      statusCode: 400,
      details: { message, ...(details ?? {}) }
    });
    this.name = "TournamentValidationError";
  }
}
