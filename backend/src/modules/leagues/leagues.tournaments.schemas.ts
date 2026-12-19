import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import {
  leagueAuthenticatedHeadersSchema,
  leagueCategorySchema,
  LeaguePlayerLinkStatusEnum,
  leagueStageCategoryParamsSchema,
  pointSchemeRulesSchema,
  tournamentStageSchema
} from "./leagues.schemas.js";
import {
  TOURNAMENT_ENGINE_STATUSES,
  TOURNAMENT_FORMATS,
  TOURNAMENT_MATCH_STAGE_TYPES,
  TOURNAMENT_MATCH_STATUSES,
  TOURNAMENT_SEEDING_MODES
} from "./leagues.tournaments.types.js";

const standardErrorResponses = {
  400: errorResponseSchema,
  401: errorResponseSchema,
  403: errorResponseSchema,
  404: errorResponseSchema,
  409: errorResponseSchema,
  500: errorResponseSchema
};

export const TournamentFormatEnum = z.enum(TOURNAMENT_FORMATS);
export const TournamentSeedingModeEnum = z.enum(TOURNAMENT_SEEDING_MODES);
export const TournamentEngineStatusEnum = z.enum(TOURNAMENT_ENGINE_STATUSES);
export const TournamentMatchStageTypeEnum = z.enum(TOURNAMENT_MATCH_STAGE_TYPES);
export const TournamentMatchStatusEnum = z.enum(TOURNAMENT_MATCH_STATUSES);

export const bestOfEnum = z.union([
  z.literal(1),
  z.literal(3),
  z.literal(5),
  z.literal(7)
]);

export const stageSetRulesSchema = z
  .object({
    defaultBestOf: bestOfEnum.default(5),
    groupStage: bestOfEnum.optional(),
    knockout: bestOfEnum.optional(),
    semifinal: bestOfEnum.optional(),
    final: bestOfEnum.optional(),
    thirdPlace: bestOfEnum.optional()
  })
  .strict();

export const setScoreItemSchema = z
  .object({
    p1: z.number().int().min(0).max(99),
    p2: z.number().int().min(0).max(99)
  })
  .strict();

export const bracketPublicParamsSchema = z.object({
  slugOrId: z.string().trim().min(1).max(191),
  tournamentId: z.string().trim().min(1).max(191),
  categoryId: z.string().trim().min(1).max(191)
});

export const bracketGroupParamsSchema = leagueStageCategoryParamsSchema.extend({
  groupId: z.string().trim().min(1).max(191)
});

export const bracketMatchParamsSchema = leagueStageCategoryParamsSchema.extend({
  matchId: z.string().trim().min(1).max(191)
});

export const configureBracketBodySchema = z
  .object({
    format: TournamentFormatEnum,
    seedingMode: TournamentSeedingModeEnum.default("SEEDED_SNAKE"),
    hasThirdPlaceMatch: z.boolean().default(false),
    playersPerGroup: z.number().int().min(2).max(16).nullable().optional(),
    advancingPerGroup: z.number().int().min(1).max(8).nullable().optional(),
    stageSetRules: stageSetRulesSchema,
    pointSchemeSnapshot: pointSchemeRulesSchema.optional()
  })
  .strict();

export const replaceBracketParticipantsBodySchema = z
  .object({
    participants: z
      .array(
        z
          .object({
            leaguePlayerId: z.string().trim().min(1).max(191),
            partnerPlayerId: z.string().trim().min(1).max(191).nullable().optional(),
            seedNumber: z.number().int().min(1).max(999).nullable().optional()
          })
          .strict()
      )
      .max(128)
  })
  .strict();

export const generateBracketBodySchema = z
  .object({
    randomSeed: z.number().int().min(1).optional(),
    onlyIfNoGamesRecorded: z.boolean().optional()
  })
  .strict()
  .default({});

export const saveGroupTiebreakBodySchema = z
  .object({
    orderedParticipantIds: z.array(z.string().trim().min(1).max(191)).min(2).max(32)
  })
  .strict();

export const updateBracketMatchBodySchema = z
  .object({
    scheduleOnly: z.boolean().optional(),
    status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "WALKOVER"]).optional(),
    winnerId: z.string().trim().min(1).max(191).nullable().optional(),
    player1SetsWon: z.number().int().min(0).max(7).optional(),
    player2SetsWon: z.number().int().min(0).max(7).optional(),
    setScores: z.array(setScoreItemSchema).max(7).optional(),
    tableNumber: z.string().trim().max(32).nullable().optional(),
    matchTime: z.string().trim().max(40).nullable().optional(),
    resetDownstream: z.boolean().default(false)
  })
  .strict()
  .superRefine((val, ctx) => {
    if (!val.scheduleOnly && !val.status) {
      ctx.addIssue({
        code: "custom",
        path: ["status"],
        message: "status is required unless scheduleOnly is true."
      });
    }
  });

export const attachScoreboardSessionBodySchema = z
  .object({
    scoreboardSessionId: z.string().trim().min(1).max(191)
  })
  .strict();

export const syncScoreboardBodySchema = z
  .object({
    resetDownstream: z.boolean().default(false)
  })
  .strict()
  .default({ resetDownstream: false });

export const tournamentParticipantViewSchema = z.object({
  id: z.string(),
  tournamentCategoryEntryId: z.string(),
  leaguePlayerId: z.string(),
  displayName: z.string(),
  clubName: z.string().nullable(),
  partnerPlayerId: z.string().nullable(),
  partnerDisplayName: z.string().nullable(),
  partnerClubName: z.string().nullable(),
  userId: z.string().nullable().optional(),
  linkedUsername: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  linkStatus: LeaguePlayerLinkStatusEnum.optional(),
  partnerUserId: z.string().nullable().optional(),
  partnerLinkedUsername: z.string().nullable().optional(),
  partnerAvatarUrl: z.string().nullable().optional(),
  partnerLinkStatus: LeaguePlayerLinkStatusEnum.optional(),
  seedNumber: z.number().int().nullable(),
  groupId: z.string().nullable(),
  manualTiebreakOrder: z.number().int().nullable(),
  finalPlacement: z.number().int().nullable()
});

export const tournamentGroupStandingRowSchema = z.object({
  participantId: z.string(),
  leaguePlayerId: z.string(),
  displayName: z.string(),
  clubName: z.string().nullable(),
  partnerPlayerId: z.string().nullable(),
  partnerDisplayName: z.string().nullable(),
  rank: z.number().int(),
  matchesPlayed: z.number().int(),
  wins: z.number().int(),
  losses: z.number().int(),
  walkoverLosses: z.number().int(),
  matchPoints: z.number().int(),
  setsWon: z.number().int(),
  setsLost: z.number().int(),
  pointsWon: z.number().int(),
  pointsLost: z.number().int(),
  setsRatio: z.number().nullable(),
  pointsRatio: z.number().nullable(),
  advances: z.boolean(),
  hasUnresolvedTie: z.boolean(),
  tiebreakMethod: z
    .enum([
      "POINTS",
      "HEAD_TO_HEAD",
      "SUBSET_SETS_RATIO",
      "SUBSET_POINTS_RATIO",
      "MANUAL",
      "DEADLOCK"
    ])
    .nullable()
});

export const knockoutSlotSourceSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("GROUP_RANK"),
    groupName: z.string(),
    groupDisplayOrder: z.number().int(),
    rank: z.number().int().min(1)
  }),
  z.object({
    type: z.literal("MATCH_WINNER"),
    roundNumber: z.number().int().min(1),
    matchOrder: z.number().int().min(1)
  }),
  z.object({
    type: z.literal("MATCH_LOSER"),
    roundNumber: z.number().int().min(1),
    matchOrder: z.number().int().min(1)
  })
]);

export const tournamentMatchViewSchema = z.object({
  id: z.string(),
  tournamentCategoryEntryId: z.string(),
  stageType: TournamentMatchStageTypeEnum,
  roundNumber: z.number().int(),
  matchOrder: z.number().int(),
  groupId: z.string().nullable(),
  player1Id: z.string().nullable(),
  player2Id: z.string().nullable(),
  winnerId: z.string().nullable(),
  player1Name: z.string().nullable(),
  player2Name: z.string().nullable(),
  player1ClubName: z.string().nullable(),
  player2ClubName: z.string().nullable(),
  player1Source: knockoutSlotSourceSchema.nullable().optional(),
  player2Source: knockoutSlotSourceSchema.nullable().optional(),
  isProjected: z.boolean().optional(),
  bestOfSets: z.number().int(),
  player1SetsWon: z.number().int(),
  player2SetsWon: z.number().int(),
  setScores: z.array(setScoreItemSchema),
  tableNumber: z.string().nullable(),
  matchTime: z.string().nullable(),
  status: TournamentMatchStatusEnum,
  nextMatchId: z.string().nullable(),
  nextMatchSlot: z.number().int().nullable(),
  loserNextMatchId: z.string().nullable(),
  loserNextMatchSlot: z.number().int().nullable(),
  scoreboardSessionId: z.string().nullable()
});

export const tournamentGroupViewSchema = z.object({
  id: z.string(),
  tournamentCategoryEntryId: z.string(),
  name: z.string(),
  displayOrder: z.number().int(),
  participants: z.array(tournamentParticipantViewSchema),
  matches: z.array(tournamentMatchViewSchema),
  standings: z.array(tournamentGroupStandingRowSchema)
});

export const placementPreviewItemSchema = z.object({
  leaguePlayerId: z.string(),
  displayName: z.string(),
  partnerPlayerId: z.string().nullable(),
  partnerDisplayName: z.string().nullable(),
  placement: z.number().int(),
  pointsAwarded: z.number().int(),
  isWalkover: z.boolean()
});

export const tournamentBracketResponseSchema = z.object({
  leagueId: z.string(),
  leagueSlug: z.string(),
  stage: tournamentStageSchema,
  category: leagueCategorySchema,
  canManage: z.boolean(),
  config: z.object({
    entryId: z.string(),
    format: TournamentFormatEnum.nullable(),
    seedingMode: TournamentSeedingModeEnum,
    hasThirdPlaceMatch: z.boolean(),
    playersPerGroup: z.number().int().nullable(),
    advancingPerGroup: z.number().int().nullable(),
    stageSetRules: stageSetRulesSchema,
    pointSchemeSnapshot: pointSchemeRulesSchema,
    engineStatus: TournamentEngineStatusEnum,
    publishedAt: z.date().nullable()
  }),
  participants: z.array(tournamentParticipantViewSchema),
  groups: z.array(tournamentGroupViewSchema),
  knockoutMatches: z.array(tournamentMatchViewSchema),
  thirdPlaceMatch: tournamentMatchViewSchema.nullable(),
  isKnockoutProjected: z.boolean(),
  allGroupMatchesCompleted: z.boolean(),
  hasUnresolvedGroupTies: z.boolean(),
  readyToPublish: z.boolean(),
  placementPreview: z.array(placementPreviewItemSchema)
});

export const getBracketRouteSchema = {
  tags: ["leagues"],
  summary: "Get tournament groups, standings, and knockout bracket for a stage category",
  headers: leagueAuthenticatedHeadersSchema,
  params: bracketPublicParamsSchema,
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const configureBracketRouteSchema = {
  tags: ["leagues"],
  summary: "Configure format, set rules, and 3rd-place match for a stage category bracket",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageCategoryParamsSchema,
  body: configureBracketBodySchema,
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const replaceBracketParticipantsRouteSchema = {
  tags: ["leagues"],
  summary: "Register or update seeded participants (and doubles partners) in a stage category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageCategoryParamsSchema,
  body: replaceBracketParticipantsBodySchema,
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const generateBracketRouteSchema = {
  tags: ["leagues"],
  summary: "Generate initial groups or single-elimination bracket draw",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageCategoryParamsSchema,
  body: generateBracketBodySchema.optional(),
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const advanceKnockoutRouteSchema = {
  tags: ["leagues"],
  summary: "Generate crossover knockout bracket from completed group standings",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageCategoryParamsSchema,
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const saveGroupTiebreakRouteSchema = {
  tags: ["leagues"],
  summary: "Save manual organizer tie-breaker order for a deadlocked group",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: bracketGroupParamsSchema,
  body: saveGroupTiebreakBodySchema,
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const updateBracketMatchRouteSchema = {
  tags: ["leagues"],
  summary: "Record or update match set scores, W.O., and auto-advance knockout progression",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: bracketMatchParamsSchema,
  body: updateBracketMatchBodySchema,
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const attachScoreboardSessionRouteSchema = {
  tags: ["leagues"],
  summary: "Attach a live scoreboard session ID to a tournament bracket match",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: bracketMatchParamsSchema,
  body: attachScoreboardSessionBodySchema,
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const syncScoreboardMatchRouteSchema = {
  tags: ["leagues"],
  summary: "Sync finished live scoreboard match set scores into a tournament bracket match",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: bracketMatchParamsSchema,
  body: syncScoreboardBodySchema.optional(),
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const publishBracketResultsRouteSchema = {
  tags: ["leagues"],
  summary: "One-click publish completed bracket placements into durable League Standings",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageCategoryParamsSchema,
  response: {
    200: tournamentBracketResponseSchema,
    ...standardErrorResponses
  }
};
