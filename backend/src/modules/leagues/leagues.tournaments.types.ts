import { AppError } from "../../shared/errors/app-error.js";
import type { SaveMatchData } from "../scoreboard/scoreboard.types.js";
import type {
  LeagueCategoryView,
  LeaguePlayerLinkStatus,
  PointSchemeRules,
  SaveStageResultPersistenceRow,
  TournamentStageView
} from "./leagues.types.js";

export const TOURNAMENT_FORMATS = [
  "ROUND_ROBIN_ONLY",
  "SINGLE_ELIMINATION",
  "GROUPS_AND_KNOCKOUT"
] as const;
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];

export const TOURNAMENT_SEEDING_MODES = ["RANDOM", "SEEDED_SNAKE"] as const;
export type TournamentSeedingMode = (typeof TOURNAMENT_SEEDING_MODES)[number];

export const TOURNAMENT_ENGINE_STATUSES = [
  "SETUP",
  "GROUPS_IN_PROGRESS",
  "KNOCKOUT_IN_PROGRESS",
  "COMPLETED"
] as const;
export type TournamentEngineStatus =
  (typeof TOURNAMENT_ENGINE_STATUSES)[number];

export const TOURNAMENT_MATCH_STAGE_TYPES = [
  "GROUP",
  "KNOCKOUT",
  "THIRD_PLACE"
] as const;
export type TournamentMatchStageType =
  (typeof TOURNAMENT_MATCH_STAGE_TYPES)[number];

export const TOURNAMENT_MATCH_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "WALKOVER",
  "BYE"
] as const;
export type TournamentMatchStatus = (typeof TOURNAMENT_MATCH_STATUSES)[number];

export type BestOfValue = 1 | 3 | 5 | 7;

export type StageSetRules = {
  defaultBestOf: BestOfValue;
  groupStage?: BestOfValue | undefined;
  knockout?: BestOfValue | undefined;
  semifinal?: BestOfValue | undefined;
  final?: BestOfValue | undefined;
  thirdPlace?: BestOfValue | undefined;
};

export const DEFAULT_STAGE_SET_RULES: StageSetRules = {
  defaultBestOf: 5,
  groupStage: 3,
  knockout: 5,
  final: 5,
  thirdPlace: 3
};

export type SetScoreItem = {
  p1: number;
  p2: number;
};

export type TournamentParticipantView = {
  id: string;
  tournamentCategoryEntryId: string;
  leaguePlayerId: string;
  displayName: string;
  clubName: string | null;
  partnerPlayerId: string | null;
  partnerDisplayName: string | null;
  partnerClubName: string | null;
  userId?: string | null | undefined;
  linkedUsername?: string | null | undefined;
  avatarUrl?: string | null | undefined;
  linkStatus?: LeaguePlayerLinkStatus | undefined;
  partnerUserId?: string | null | undefined;
  partnerLinkedUsername?: string | null | undefined;
  partnerAvatarUrl?: string | null | undefined;
  partnerLinkStatus?: LeaguePlayerLinkStatus | undefined;
  seedNumber: number | null;
  groupId: string | null;
  manualTiebreakOrder: number | null;
  finalPlacement: number | null;
};

export type GroupTiebreakMethod =
  | "POINTS"
  | "HEAD_TO_HEAD"
  | "SUBSET_SETS_RATIO"
  | "SUBSET_POINTS_RATIO"
  | "MANUAL"
  | "DEADLOCK";

export type TournamentGroupStandingRow = {
  participantId: string;
  leaguePlayerId: string;
  displayName: string;
  clubName: string | null;
  partnerPlayerId: string | null;
  partnerDisplayName: string | null;
  rank: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  walkoverLosses: number;
  matchPoints: number;
  setsWon: number;
  setsLost: number;
  pointsWon: number;
  pointsLost: number;
  setsRatio: number | null;
  pointsRatio: number | null;
  advances: boolean;
  hasUnresolvedTie: boolean;
  tiebreakMethod: GroupTiebreakMethod | null;
};

export type TournamentGroupView = {
  id: string;
  tournamentCategoryEntryId: string;
  name: string;
  displayOrder: number;
  participants: TournamentParticipantView[];
  matches: TournamentMatchView[];
  standings: TournamentGroupStandingRow[];
};

export type KnockoutSlotSource =
  | {
      type: "GROUP_RANK";
      groupName: string;
      groupDisplayOrder: number;
      rank: number;
    }
  | {
      type: "MATCH_WINNER";
      roundNumber: number;
      matchOrder: number;
    }
  | {
      type: "MATCH_LOSER";
      roundNumber: number;
      matchOrder: number;
    };

export type TournamentMatchView = {
  id: string;
  tournamentCategoryEntryId: string;
  stageType: TournamentMatchStageType;
  roundNumber: number;
  matchOrder: number;
  groupId: string | null;
  player1Id: string | null;
  player2Id: string | null;
  winnerId: string | null;
  player1Name: string | null;
  player2Name: string | null;
  player1ClubName: string | null;
  player2ClubName: string | null;
  player1Source?: KnockoutSlotSource | null | undefined;
  player2Source?: KnockoutSlotSource | null | undefined;
  isProjected?: boolean | undefined;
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
};

export type PlacementPreviewItem = {
  leaguePlayerId: string;
  displayName: string;
  partnerPlayerId: string | null;
  partnerDisplayName: string | null;
  placement: number;
  pointsAwarded: number;
  isWalkover: boolean;
};

export type TournamentBracketEntryRecord = {
  entryId: string;
  tournamentId: string;
  categoryId: string;
  leagueId: string;
  pointSchemeSnapshot: PointSchemeRules;
  format: TournamentFormat | null;
  seedingMode: TournamentSeedingMode;
  hasThirdPlaceMatch: boolean;
  playersPerGroup: number | null;
  advancingPerGroup: number | null;
  stageSetRules: StageSetRules;
  engineStatus: TournamentEngineStatus;
  publishedAt: Date | null;
  participants: TournamentParticipantView[];
  groups: Array<{
    id: string;
    tournamentCategoryEntryId: string;
    name: string;
    displayOrder: number;
  }>;
  matches: TournamentMatchView[];
};

export type TournamentBracketResponse = {
  leagueId: string;
  leagueSlug: string;
  stage: TournamentStageView;
  category: LeagueCategoryView;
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

export type ConfigureBracketInput = {
  format: TournamentFormat;
  seedingMode: TournamentSeedingMode;
  hasThirdPlaceMatch: boolean;
  playersPerGroup?: number | null | undefined;
  advancingPerGroup?: number | null | undefined;
  stageSetRules: StageSetRules;
  pointSchemeSnapshot?: PointSchemeRules | undefined;
};

export type BracketParticipantInputItem = {
  leaguePlayerId: string;
  partnerPlayerId?: string | null | undefined;
  seedNumber?: number | null | undefined;
};

export type DelegatedMatchWrite = {
  userId: string;
  revision: number;
  manualResultKey?: string;
  history?: SaveMatchData;
};

export type UpdateMatchScorePersistenceInput = {
  delegated?: DelegatedMatchWrite | undefined;
  correction?: {
    actorUserId: string;
    previousStatus: TournamentMatchStatus;
    previousWinnerId: string | null;
    previousSetScores: SetScoreItem[];
  } | undefined;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "WALKOVER";
  winnerId: string | null;
  player1SetsWon: number;
  player2SetsWon: number;
  setScores: SetScoreItem[];
  tableNumber?: string | null | undefined;
  matchTime?: string | null | undefined;
  resetDownstream: boolean;
};

export type MatchDraftCreateSpec = {
  tempId: string;
  stageType: TournamentMatchStageType;
  roundNumber: number;
  matchOrder: number;
  groupTempId?: string | undefined;
  player1ParticipantId: string | null;
  player2ParticipantId: string | null;
  winnerParticipantId: string | null;
  bestOfSets: number;
  status: TournamentMatchStatus;
  nextMatchTempId: string | null;
  nextMatchSlot: 1 | 2 | null;
  loserNextMatchTempId: string | null;
  loserNextMatchSlot: 1 | 2 | null;
};

export type GroupDraftCreateSpec = {
  tempId: string;
  name: string;
  displayOrder: number;
  participantIds: string[];
};

export interface ScoreboardMatchLookup {
  findFinishedMatchBySessionId(sessionId: string): Promise<{
    sessionId: string;
    matchId: string;
    format: "SINGLES" | "DOUBLES";
    bestOf: number;
    games: Array<{ gameNumber: number; team1Points: number; team2Points: number }>;
  } | null>;
}

export interface TournamentEngineRepository {
  ensureAndGetEntry(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    defaultRules: PointSchemeRules
  ): Promise<TournamentBracketEntryRecord>;
  getEntryOrNull(
    leagueId: string,
    tournamentId: string,
    categoryId: string
  ): Promise<TournamentBracketEntryRecord | null>;
  saveConfig(
    entryId: string,
    input: {
      format: TournamentFormat;
      seedingMode: TournamentSeedingMode;
      hasThirdPlaceMatch: boolean;
      playersPerGroup: number | null;
      advancingPerGroup: number | null;
      stageSetRules: StageSetRules;
      pointSchemeSnapshot: PointSchemeRules;
    }
  ): Promise<void>;
  replaceParticipants(
    entryId: string,
    participants: BracketParticipantInputItem[]
  ): Promise<void>;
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
  updateMatchSchedule?(
    entryId: string,
    matchId: string,
    tableNumber: string | null,
    matchTime: string | null
  ): Promise<void>;
  attachScoreboardSession(
    entryId: string,
    matchId: string,
    scoreboardSessionId: string
  ): Promise<void>;
  publishPlacementsToResults(params: {
    entryId: string;
    tournamentId: string;
    participantPlacements: Array<{ participantId: string; finalPlacement: number }>;
    results: SaveStageResultPersistenceRow[];
  }): Promise<void>;
}

export class BracketDownstreamStartedError extends AppError {
  public constructor(affectedMatchIds: string[]) {
    super({
      code: "BRACKET_DOWNSTREAM_MATCH_STARTED",
      messageKey: "errors.leagues.bracket_downstream_started",
      statusCode: 409,
      details: { affectedMatchIds }
    });
    this.name = "BracketDownstreamStartedError";
  }
}
