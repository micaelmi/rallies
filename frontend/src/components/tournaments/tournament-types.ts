import type {
  LeagueMatchFormat,
  LeagueVisibility,
  PlacementPreviewItemView,
  PointSchemeRules,
  StageSetRules,
  TournamentEngineStatus,
  TournamentFormat,
  TournamentGroupView,
  TournamentMatchView,
  TournamentMode,
  TournamentParticipantView,
  TournamentSeedingMode,
  TournamentStatus
} from "@/components/leagues/league-types";

export const STANDALONE_TOURNAMENT_CREATE_COIN_COST = 150;
export const STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES = 3;
export const STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST = 25;
export const STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS = 7;

export type StandaloneTournamentSummaryView = {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  imageUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  status: TournamentStatus;
  mode: TournamentMode;
  visibility: LeagueVisibility;
  createdById: string;
  categoriesCount: number;
  createdAt: string;
  updatedAt: string;
};

export type StandaloneCategorySummaryView = {
  id: string;
  tournamentId: string;
  code: string;
  name: string;
  matchFormat: LeagueMatchFormat;
  displayOrder: number;
  format: TournamentFormat | null;
  engineStatus: TournamentEngineStatus;
  participantsCount: number;
  publishedAt: string | null;
  updatedAt: string;
};

export type StandaloneTournamentDetailView = StandaloneTournamentSummaryView & {
  canManage: boolean;
  categories: StandaloneCategorySummaryView[];
};

export type StandaloneBracketResponseView = {
  tournament: StandaloneTournamentSummaryView;
  category: StandaloneCategorySummaryView;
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
    publishedAt: string | null;
  };
  participants: TournamentParticipantView[];
  groups: TournamentGroupView[];
  knockoutMatches: TournamentMatchView[];
  thirdPlaceMatch: TournamentMatchView | null;
  isKnockoutProjected?: boolean | undefined;
  allGroupMatchesCompleted: boolean;
  hasUnresolvedGroupTies: boolean;
  readyToPublish: boolean;
  placementPreview: PlacementPreviewItemView[];
};
