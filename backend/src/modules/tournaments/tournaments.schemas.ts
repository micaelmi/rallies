import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import {
  leagueAuthenticatedHeadersSchema,
  LeagueInviteResponseActionEnum,
  LeagueMatchFormatEnum,
  LeaguePlayerLinkStatusEnum,
  LeagueVisibilityEnum,
  pointSchemeRulesSchema,
  TournamentModeEnum,
  TournamentStatusEnum
} from "../leagues/leagues.schemas.js";
import {
  attachScoreboardSessionBodySchema,
  generateBracketBodySchema,
  placementPreviewItemSchema,
  saveGroupTiebreakBodySchema,
  stageSetRulesSchema,
  syncScoreboardBodySchema,
  TournamentEngineStatusEnum,
  TournamentFormatEnum,
  tournamentGroupViewSchema,
  tournamentMatchViewSchema,
  tournamentParticipantViewSchema,
  TournamentSeedingModeEnum,
  updateBracketMatchBodySchema
} from "../leagues/leagues.tournaments.schemas.js";

const standardErrorResponses = {
  400: errorResponseSchema,
  401: errorResponseSchema,
  403: errorResponseSchema,
  404: errorResponseSchema,
  409: errorResponseSchema,
  500: errorResponseSchema
};

export const tournamentIdParamSchema = z.object({
  id: z.string().trim().min(1).max(191)
});

const tournamentManagerListSchema = z.array(z.object({
  userId: z.string(),
  name: z.string().nullable(),
  username: z.string().nullable(),
  avatarUrl: z.string().nullable()
}));

export const listTournamentManagersSchema = {
  params: tournamentIdParamSchema,
  response: { 200: tournamentManagerListSchema, ...standardErrorResponses }
};

export const grantTournamentManagerSchema = {
  ...listTournamentManagersSchema,
  body: z.strictObject({ username: z.string().trim().min(1).max(80) })
};

export const revokeTournamentManagerSchema = {
  ...listTournamentManagersSchema,
  params: tournamentIdParamSchema.extend({ userId: z.string().min(1).max(191) })
};

export const tournamentCategoryParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  entryId: z.string().trim().min(1).max(191)
});

export const tournamentGroupParamsSchema = tournamentCategoryParamsSchema.extend({
  groupId: z.string().trim().min(1).max(191)
});

export const tournamentMatchParamsSchema = tournamentCategoryParamsSchema.extend({
  matchId: z.string().trim().min(1).max(191)
});

export const tournamentUmpireRouteSchema = {
  params: tournamentIdParamSchema.extend({ matchId: z.string().min(1).max(191) }),
  response: {
    200: z.object({ revision: z.number().int(), umpire: tournamentManagerListSchema.element.nullable() }),
    ...standardErrorResponses
  }
};

export const updateTournamentUmpireRouteSchema = {
  ...tournamentUmpireRouteSchema,
  body: z.union([
    z.strictObject({
      revision: z.number().int().nonnegative(),
      username: z.string().trim().min(1).max(80).nullable()
    }),
    z.strictObject({ revision: z.number().int().nonnegative(), takeover: z.literal(true) }),
    z.strictObject({ revision: z.number().int().nonnegative(), closeLive: z.literal(true) })
  ])
};

export const submitUmpireResultRouteSchema = {
  params: tournamentUmpireRouteSchema.params,
  body: z.discriminatedUnion("status", [
    z.strictObject({
      revision: z.number().int().nonnegative(), status: z.literal("COMPLETED"),
      setScores: z.array(z.strictObject({ p1: z.number().int().nonnegative(), p2: z.number().int().nonnegative() })).min(1).max(9)
    }),
    z.strictObject({
      revision: z.number().int().nonnegative(), status: z.literal("WALKOVER"),
      winnerId: z.string().min(1).max(191)
    })
  ]),
  response: { 200: z.object({ matchId: z.string() }), ...standardErrorResponses }
};

export const listMyUmpireMatchesRouteSchema = {
  querystring: z.strictObject({
    offset: z.coerce.number().int().nonnegative().max(100000).default(0),
    tournamentId: z.string().trim().min(1).max(191).optional()
  }),
  response: {
    200: z.object({
      hasMore: z.boolean(),
      items: z.array(z.object({
        tournament: z.object({ id: z.string(), name: z.string() }),
        revision: z.number().int(),
        matchFormat: LeagueMatchFormatEnum,
        match: tournamentMatchViewSchema.pick({
          id: true, status: true, player1Id: true, player2Id: true,
          player1Name: true, player2Name: true, bestOfSets: true,
          tableNumber: true, matchTime: true, scoreboardSessionId: true,
          winnerId: true, setScores: true
        })
      }))
    }),
    ...standardErrorResponses
  }
};

export const tournamentParticipantParamsSchema =
  tournamentCategoryParamsSchema.extend({
    participantId: z.string().trim().min(1).max(191)
  });

export const searchTournamentsQuerySchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    status: TournamentStatusEnum.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const createStandaloneTournamentBodySchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    description: z.string().trim().max(2000).nullable().optional(),
    location: z.string().trim().max(160).nullable().optional(),
    imageUrl: z.url({ protocol: /^https?$/ }).max(2048).nullable().optional(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime().nullable().optional(),
    visibility: LeagueVisibilityEnum.default("PUBLIC"),
    initialCategoryName: z.string().trim().min(2).max(120).default("Open Singles"),
    initialCategoryCode: z.string().trim().min(2).max(40).default("OPEN"),
    initialMatchFormat: LeagueMatchFormatEnum.default("SINGLES"),
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const updateStandaloneTournamentBodySchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    location: z.string().trim().max(160).nullable().optional(),
    imageUrl: z.url({ protocol: /^https?$/ }).max(2048).nullable().optional(),
    startsAt: z.iso.datetime().optional(),
    endsAt: z.iso.datetime().nullable().optional(),
    status: TournamentStatusEnum.optional(),
    visibility: LeagueVisibilityEnum.optional()
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one field must be provided."
  });

export const createStandaloneCategoryBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().min(2).max(40),
    matchFormat: LeagueMatchFormatEnum.default("SINGLES"),
    displayOrder: z.number().int().min(0).max(999).default(0),
    idempotencyKey: z.uuid({ version: "v4" }).optional()
  })
  .strict();

export const updateStandaloneCategoryBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    code: z.string().trim().min(2).max(40).optional(),
    matchFormat: LeagueMatchFormatEnum.optional(),
    displayOrder: z.number().int().min(0).max(999).optional()
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one field must be provided."
  });

export const configureStandaloneBracketBodySchema = z
  .object({
    format: TournamentFormatEnum,
    seedingMode: TournamentSeedingModeEnum.default("SEEDED_SNAKE"),
    hasThirdPlaceMatch: z.boolean().default(false),
    playersPerGroup: z.number().int().min(2).max(16).nullable().optional(),
    advancingPerGroup: z.number().int().min(1).max(8).nullable().optional(),
    stageSetRules: stageSetRulesSchema
  })
  .strict();

export const replaceStandaloneParticipantsBodySchema = z
  .object({
    participants: z
      .array(
        z
          .object({
            displayName: z.string().trim().min(1).max(120),
            clubName: z.string().trim().max(120).nullable().optional(),
            username: z.string().trim().max(40).nullable().optional(),
            partnerDisplayName: z.string().trim().min(1).max(120).nullable().optional(),
            partnerClubName: z.string().trim().max(120).nullable().optional(),
            partnerUsername: z.string().trim().max(40).nullable().optional(),
            seedNumber: z.number().int().min(1).max(999).nullable().optional()
          })
          .strict()
      )
      .max(128)
  })
  .strict();

export const updateStandaloneParticipantBodySchema = z
  .object({
    displayName: z.string().trim().min(1).max(120).optional(),
    clubName: z.string().trim().max(120).nullable().optional(),
    username: z.string().trim().max(40).nullable().optional(),
    partnerDisplayName: z.string().trim().min(1).max(120).nullable().optional(),
    partnerClubName: z.string().trim().max(120).nullable().optional(),
    partnerUsername: z.string().trim().max(40).nullable().optional()
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one field must be provided."
  });

export const standaloneTournamentSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  imageUrl: z.string().nullable(),
  startsAt: z.date(),
  endsAt: z.date().nullable(),
  status: TournamentStatusEnum,
  mode: TournamentModeEnum,
  visibility: LeagueVisibilityEnum,
  createdById: z.string(),
  categoriesCount: z.number().int(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const standaloneCategorySummarySchema = z.object({
  id: z.string(),
  tournamentId: z.string(),
  code: z.string(),
  name: z.string(),
  matchFormat: LeagueMatchFormatEnum,
  displayOrder: z.number().int(),
  format: TournamentFormatEnum.nullable(),
  engineStatus: TournamentEngineStatusEnum,
  participantsCount: z.number().int(),
  publishedAt: z.date().nullable(),
  updatedAt: z.date()
});

export const standaloneTournamentDetailSchema =
  standaloneTournamentSummarySchema.extend({
    canManage: z.boolean(),
    categories: z.array(standaloneCategorySummarySchema)
  });

export const standaloneBracketResponseSchema = z.object({
  tournament: standaloneTournamentSummarySchema,
  category: standaloneCategorySummarySchema,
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

export const deleteStandaloneEntityResponseSchema = z.object({
  deleted: z.literal(true),
  id: z.string()
});

export const profileTournamentUsernameParamsSchema = z
  .object({
    username: z.string().trim().min(1).max(40)
  })
  .strict();

export const profileTournamentParticipantParamsSchema = z
  .object({
    participantId: z.string().trim().min(1).max(191)
  })
  .strict();

export const updateMyTournamentVisibilityBodySchema = z
  .object({
    showOnProfile: z.boolean()
  })
  .strict();

export const respondTournamentInviteBodySchema = z
  .object({
    action: LeagueInviteResponseActionEnum
  })
  .strict();

export const profileStandaloneTournamentResultSchema = z.object({
  participantId: z.string(),
  tournamentId: z.string(),
  tournamentName: z.string(),
  location: z.string().nullable(),
  startsAt: z.date(),
  tournamentStatus: TournamentStatusEnum,
  categoryId: z.string(),
  categoryName: z.string(),
  categoryCode: z.string(),
  matchFormat: LeagueMatchFormatEnum,
  playerDisplayName: z.string(),
  partnerDisplayName: z.string().nullable(),
  finalPlacement: z.number().int().nullable(),
  engineStatus: TournamentEngineStatusEnum,
  showOnProfile: z.boolean()
});

export const profileStandaloneTournamentResultsResponseSchema = z.object({
  username: z.string(),
  canManageVisibility: z.boolean(),
  items: z.array(profileStandaloneTournamentResultSchema)
});

export const updateMyTournamentVisibilityResponseSchema = z.object({
  participantId: z.string(),
  showOnProfile: z.boolean()
});

export const respondTournamentInviteResponseSchema = z.object({
  participantId: z.string(),
  linkStatus: LeaguePlayerLinkStatusEnum
});

export const searchTournamentsRouteSchema = {
  tags: ["tournaments"],
  summary: "Search public standalone tournaments",
  querystring: searchTournamentsQuerySchema,
  response: {
    200: z.object({
      items: z.array(standaloneTournamentSummarySchema),
      page: z.number().int(),
      limit: z.number().int(),
      total: z.number().int()
    }),
    ...standardErrorResponses
  }
};

export const listMyTournamentsRouteSchema = {
  tags: ["tournaments"],
  summary: "List standalone tournaments created by the authenticated user",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  response: {
    200: z.object({
      items: z.array(standaloneTournamentSummarySchema)
    }),
    ...standardErrorResponses
  }
};

export const createStandaloneTournamentRouteSchema = {
  tags: ["tournaments"],
  summary: "Create a standalone tournament (charges 150 coins via WalletService)",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  body: createStandaloneTournamentBodySchema,
  response: {
    201: standaloneTournamentDetailSchema,
    ...standardErrorResponses,
    402: errorResponseSchema
  }
};

export const getStandaloneTournamentRouteSchema = {
  tags: ["tournaments"],
  summary: "Get standalone tournament details and categories",
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentIdParamSchema,
  response: {
    200: standaloneTournamentDetailSchema,
    ...standardErrorResponses
  }
};

export const updateStandaloneTournamentRouteSchema = {
  tags: ["tournaments"],
  summary: "Update a standalone tournament",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentIdParamSchema,
  body: updateStandaloneTournamentBodySchema,
  response: {
    200: standaloneTournamentDetailSchema,
    ...standardErrorResponses
  }
};

export const deleteStandaloneTournamentRouteSchema = {
  tags: ["tournaments"],
  summary: "Delete a standalone tournament and all its categories and brackets",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentIdParamSchema,
  response: {
    200: deleteStandaloneEntityResponseSchema,
    ...standardErrorResponses
  }
};

export const createStandaloneCategoryRouteSchema = {
  tags: ["tournaments"],
  summary: "Create a category in a standalone tournament",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentIdParamSchema,
  body: createStandaloneCategoryBodySchema,
  response: {
    201: standaloneCategorySummarySchema,
    ...standardErrorResponses
  }
};

export const updateStandaloneCategoryRouteSchema = {
  tags: ["tournaments"],
  summary: "Update a category in a standalone tournament",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentCategoryParamsSchema,
  body: updateStandaloneCategoryBodySchema,
  response: {
    200: standaloneCategorySummarySchema,
    ...standardErrorResponses
  }
};

export const deleteStandaloneCategoryRouteSchema = {
  tags: ["tournaments"],
  summary: "Delete a category from a standalone tournament",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentCategoryParamsSchema,
  response: {
    200: deleteStandaloneEntityResponseSchema,
    ...standardErrorResponses
  }
};

export const getStandaloneBracketRouteSchema = {
  tags: ["tournaments"],
  summary: "Get groups, standings, and knockout bracket for a standalone category",
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentCategoryParamsSchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const configureStandaloneBracketRouteSchema = {
  tags: ["tournaments"],
  summary: "Configure format, seeding, set rules, and 3rd-place match for a standalone category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentCategoryParamsSchema,
  body: configureStandaloneBracketBodySchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const replaceStandaloneParticipantsRouteSchema = {
  tags: ["tournaments"],
  summary: "Register or replace participants (and doubles partners) in a standalone category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentCategoryParamsSchema,
  body: replaceStandaloneParticipantsBodySchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const generateStandaloneBracketRouteSchema = {
  tags: ["tournaments"],
  summary: "Generate groups or single-elimination bracket draw for a standalone category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentCategoryParamsSchema,
  body: generateBracketBodySchema.optional(),
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const saveStandaloneTiebreakRouteSchema = {
  tags: ["tournaments"],
  summary: "Save manual tie-break resolution for a group in a standalone tournament",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentGroupParamsSchema,
  body: saveGroupTiebreakBodySchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const advanceStandaloneKnockoutRouteSchema = {
  tags: ["tournaments"],
  summary: "Advance top group finishers into the crossover knockout bracket",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentCategoryParamsSchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const updateStandaloneMatchRouteSchema = {
  tags: ["tournaments"],
  summary: "Update set scores or W.O. result with downstream reset protection",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentMatchParamsSchema,
  body: updateBracketMatchBodySchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const attachStandaloneScoreboardRouteSchema = {
  tags: ["tournaments"],
  summary: "Attach a live Scoreboard session ID to a standalone tournament match",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentMatchParamsSchema,
  body: attachScoreboardSessionBodySchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const syncStandaloneScoreboardRouteSchema = {
  tags: ["tournaments"],
  summary: "Sync finished live Scoreboard match sets into a standalone tournament match",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentMatchParamsSchema,
  body: syncScoreboardBodySchema.optional(),
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const completeStandaloneBracketRouteSchema = {
  tags: ["tournaments"],
  summary: "Finalize placements and podium for a standalone tournament category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentCategoryParamsSchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const getProfileTournamentResultsRouteSchema = {
  tags: ["tournaments"],
  summary: "Get standalone tournament results linked to a player profile",
  headers: leagueAuthenticatedHeadersSchema,
  params: profileTournamentUsernameParamsSchema,
  response: {
    200: profileStandaloneTournamentResultsResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const updateMyTournamentResultVisibilityRouteSchema = {
  tags: ["tournaments"],
  summary: "Show or hide a standalone tournament result on the authenticated user's profile",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: profileTournamentParticipantParamsSchema,
  body: updateMyTournamentVisibilityBodySchema,
  response: {
    200: updateMyTournamentVisibilityResponseSchema,
    ...standardErrorResponses
  }
};

export const updateStandaloneParticipantRouteSchema = {
  tags: ["tournaments"],
  summary: "Update a competitor's display name, @username link, or club without resetting the draw",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: tournamentParticipantParamsSchema,
  body: updateStandaloneParticipantBodySchema,
  response: {
    200: standaloneBracketResponseSchema,
    ...standardErrorResponses
  }
};

export const respondTournamentInviteRouteSchema = {
  tags: ["tournaments"],
  summary: "Accept or decline a pending standalone tournament participant link invitation",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: profileTournamentParticipantParamsSchema,
  body: respondTournamentInviteBodySchema,
  response: {
    200: respondTournamentInviteResponseSchema,
    ...standardErrorResponses
  }
};
