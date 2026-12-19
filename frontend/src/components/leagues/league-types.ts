export const LEAGUE_MONTHLY_COIN_COST = 300;
export const TOURNAMENT_CREATE_COIN_COST = 100;

export type LeagueVisibility = "PUBLIC" | "PRIVATE";
export type LeagueBillingStatus = "ACTIVE" | "EXPIRED";
export type LeagueMatchFormat = "SINGLES" | "DOUBLES";
export type TournamentStatus =
  | "DRAFT"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "ARCHIVED";
export type TournamentMode = "MANUAL_RESULTS" | "MANAGED_BRACKET";
export type TournamentCategoryEntryStatus = "ACTIVE" | "CANCELLED_NO_QUORUM";
export type MergeConflictResolution = "KEEP_HIGHER_POINTS" | "KEEP_TARGET";

export type TournamentFormat =
  | "ROUND_ROBIN_ONLY"
  | "SINGLE_ELIMINATION"
  | "GROUPS_AND_KNOCKOUT";
export type TournamentSeedingMode = "RANDOM" | "SEEDED_SNAKE";
export type TournamentEngineStatus =
  | "SETUP"
  | "GROUPS_IN_PROGRESS"
  | "KNOCKOUT_IN_PROGRESS"
  | "COMPLETED";
export type TournamentMatchStageType = "GROUP" | "KNOCKOUT" | "THIRD_PLACE";
export type TournamentMatchStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "WALKOVER"
  | "BYE";
export type BestOfValue = 1 | 3 | 5 | 7;

export type StageSetRules = {
  defaultBestOf: BestOfValue;
  groupStage?: BestOfValue;
  knockout?: BestOfValue;
  semifinal?: BestOfValue;
  final?: BestOfValue;
  thirdPlace?: BestOfValue;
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
  tiebreakMethod:
    | "POINTS"
    | "HEAD_TO_HEAD"
    | "SUBSET_SETS_RATIO"
    | "SUBSET_POINTS_RATIO"
    | "MANUAL"
    | "DEADLOCK"
    | null;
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
  tableNumber?: string | null | undefined;
  matchTime?: string | null | undefined;
  status: TournamentMatchStatus;
  nextMatchId: string | null;
  nextMatchSlot: number | null;
  loserNextMatchId: string | null;
  loserNextMatchSlot: number | null;
  scoreboardSessionId: string | null;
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

export type PlacementPreviewItemView = {
  leaguePlayerId: string;
  displayName: string;
  partnerPlayerId: string | null;
  partnerDisplayName: string | null;
  placement: number;
  pointsAwarded: number;
  isWalkover: boolean;
};

export type TournamentBracketResponseView = {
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

export type BracketEngineView = {
  stage?: { id: string };
  tournament?: { id: string };
  category: { id: string; code: string; name: string; matchFormat: LeagueMatchFormat };
  canManage: boolean;
  config: TournamentBracketResponseView["config"];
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

export type LeagueSummaryView = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  ownerId: string;
  visibility: LeagueVisibility;
  monthlyCoinCost: number;
  billingStatus: LeagueBillingStatus;
  billingExpiresAt: string | null;
  seasonsCount: number;
  stagesCount: number;
  playersCount: number;
  createdAt: string;
  updatedAt: string;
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
};

export type LeagueSeasonView = {
  id: string;
  leagueId: string;
  name: string;
  isActive: boolean;
  categories: LeagueCategoryView[];
};

export type LeaguePointSchemeView = {
  id: string;
  leagueId: string;
  name: string;
  isDefault: boolean;
  rules: PointSchemeRules;
};

export type TournamentCategoryEntrySummaryView = {
  id: string;
  tournamentId: string;
  categoryId: string;
  status: TournamentCategoryEntryStatus;
  pointSchemeSnapshot: PointSchemeRules;
  resultsCount: number;
  updatedAt: string;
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
  startsAt: string;
  status: TournamentStatus;
  mode: "MANUAL_RESULTS" | "MANAGED_BRACKET";
  categoryEntries: TournamentCategoryEntrySummaryView[];
  createdAt?: string;
};

export type LeagueDetailView = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  ownerId: string;
  visibility: LeagueVisibility;
  monthlyCoinCost: number;
  billingStatus: LeagueBillingStatus;
  lastBilledAt: string | null;
  billingExpiresAt: string | null;
  canManage: boolean;
  seasons: LeagueSeasonView[];
  pointSchemes: LeaguePointSchemeView[];
  stages: TournamentStageView[];
  playersCount: number;
  createdAt: string;
  updatedAt: string;
};

export type LeaguePlayerGender = "M" | "F";
export type LeaguePlayerLinkStatus = "UNLINKED" | "PENDING" | "ACCEPTED" | "DECLINED";
export type LeaguePlayerInviteStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";

export type LeaguePlayerWithHintsView = {
  id: string;
  leagueId: string;
  displayName: string;
  normalizedName: string;
  clubName: string | null;
  affiliation: string | null;
  countryCode: string | null;
  birthDate?: string | null;
  gender?: LeaguePlayerGender | null;
  rating?: number | null;
  userId: string | null;
  linkStatus: LeaguePlayerLinkStatus;
  linkedUsername: string | null;
  linkedFullName: string | null;
  linkedAvatarUrl: string | null;
  pendingInviteId: string | null;
  potentialDuplicates: Array<{
    id: string;
    displayName: string;
    clubName: string | null;
  }>;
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
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProfileLeaguePodiumView = {
  tournamentId: string;
  stageNumber: number | null;
  stageName: string;
  startsAt: string;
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
  showOnProfile?: boolean | undefined;
};

export type ProfileLeagueRankingsResponseView = {
  username: string;
  canManageVisibility?: boolean | undefined;
  items: ProfileLeagueStandingCardView[];
};

export type TournamentResultView = {
  id: string;
  tournamentCategoryEntryId: string;
  leaguePlayerId: string;
  leaguePlayerName: string;
  leaguePlayerClubName: string | null;
  partnerPlayerId: string | null;
  partnerPlayerName: string | null;
  partnerPlayerClubName: string | null;
  placement: number;
  pointsAwarded: number;
  isWalkover: boolean;
};

export type StageCategoryEntryDetailView = {
  id: string;
  tournamentId: string;
  categoryId: string;
  status: TournamentCategoryEntryStatus;
  pointSchemeSnapshot: PointSchemeRules;
  results: TournamentResultView[];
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

export type StandingsStageColumnView = {
  tournamentId: string;
  stageNumber: number | null;
  name: string;
  startsAt: string;
  status: TournamentStatus;
  entryStatus: TournamentCategoryEntryStatus | null;
};

export type StandingsStageCellView = {
  tournamentId: string;
  stageNumber: number | null;
  stageName: string;
  placement: number;
  pointsAwarded: number;
  partnerPlayerId: string | null;
  partnerDisplayName: string | null;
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
  stageBreakdown: StandingsStageCellView[];
};

export type StandingsResponseView = {
  leagueId: string;
  leagueSlug: string;
  seasonId: string | null;
  seasonName: string | null;
  category: LeagueCategoryView | null;
  viewMode: "SEASON" | "STAGE";
  tournamentId: string | null;
  entryStatus: TournamentCategoryEntryStatus | null;
  stages: StandingsStageColumnView[];
  podium: PodiumGroupView[];
  rows: StandingsRowView[];
};

export type MergePreviewView = {
  sourcePlayer: LeaguePlayerWithHintsView;
  targetPlayer: LeaguePlayerWithHintsView;
  sourceResultCount: number;
  targetResultCount: number;
  conflicts: Array<{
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
  }>;
};

export function resolvePointsForPlacementClient(
  placement: number,
  isWalkover: boolean,
  rules: PointSchemeRules
): number {
  if (isWalkover) return 0;
  const exact = rules.placements[String(placement)];
  if (typeof exact === "number" && Number.isFinite(exact)) {
    return Math.max(0, Math.trunc(exact));
  }
  const ranks = Object.keys(rules.placements)
    .map((k) => Number(k))
    .filter((n) => Number.isInteger(n) && n > 0)
    .sort((a, b) => a - b);
  const tier = ranks.find((r) => r >= placement);
  if (tier !== undefined) {
    return Math.max(0, Math.trunc(rules.placements[String(tier)] ?? rules.participation));
  }
  return Math.max(0, Math.trunc(rules.participation));
}
