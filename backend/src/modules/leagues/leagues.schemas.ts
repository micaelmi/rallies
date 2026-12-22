import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import {
  LEAGUE_BILLING_STATUSES,
  LEAGUE_INVITE_RESPONSE_ACTIONS,
  LEAGUE_MATCH_FORMATS,
  LEAGUE_MEMBER_ROLES,
  LEAGUE_PLAYER_GENDERS,
  LEAGUE_PLAYER_INVITE_STATUSES,
  LEAGUE_PLAYER_LINK_STATUSES,
  LEAGUE_VISIBILITIES,
  MERGE_CONFLICT_RESOLUTIONS,
  TOURNAMENT_CATEGORY_ENTRY_STATUSES,
  TOURNAMENT_MODES,
  TOURNAMENT_STATUSES
} from "./leagues.types.js";

export const leagueAuthenticatedHeadersSchema = localeHeaderSchema.extend({
  authorization: z.string().min(1).optional()
});

export const LeagueVisibilityEnum = z.enum(LEAGUE_VISIBILITIES);
export const LeagueBillingStatusEnum = z.enum(LEAGUE_BILLING_STATUSES);
export const LeagueMemberRoleEnum = z.enum(LEAGUE_MEMBER_ROLES);
export const LeaguePlayerLinkStatusEnum = z.enum(LEAGUE_PLAYER_LINK_STATUSES);
export const LeaguePlayerGenderEnum = z.enum(LEAGUE_PLAYER_GENDERS);

export const LeaguePlayerInviteStatusEnum = z.enum(
  LEAGUE_PLAYER_INVITE_STATUSES
);
export const LeagueInviteResponseActionEnum = z.enum(
  LEAGUE_INVITE_RESPONSE_ACTIONS
);
export const TournamentStatusEnum = z.enum(TOURNAMENT_STATUSES);
export const TournamentModeEnum = z.enum(TOURNAMENT_MODES);
export const TournamentCategoryEntryStatusEnum = z.enum(
  TOURNAMENT_CATEGORY_ENTRY_STATUSES
);
export const LeagueMatchFormatEnum = z.enum(LEAGUE_MATCH_FORMATS);
export const MergeConflictResolutionEnum = z.enum(MERGE_CONFLICT_RESOLUTIONS);

export const pointSchemeRulesSchema = z
  .object({
    placements: z.record(
      z.string().regex(/^[1-9]\d*$/, "Placement key must be a positive integer."),
      z.number().int().min(0).max(100_000)
    ),
    participation: z.number().int().min(0).max(100_000)
  })
  .strict();

export const leagueIdParamSchema = z.object({
  id: z.string().trim().min(1).max(191)
});

export const leagueSlugOrIdParamSchema = z.object({
  slugOrId: z.string().trim().min(1).max(191)
});

export const leagueMemberParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  userId: z.string().trim().min(1).max(191)
});

export const leagueSeasonParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  seasonId: z.string().trim().min(1).max(191)
});

export const leagueCategoryParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  seasonId: z.string().trim().min(1).max(191),
  categoryId: z.string().trim().min(1).max(191)
});

export const leaguePointSchemeParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  schemeId: z.string().trim().min(1).max(191)
});

export const leaguePlayerParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  playerId: z.string().trim().min(1).max(191)
});

export const leagueStageParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  tournamentId: z.string().trim().min(1).max(191)
});

export const leagueStageCategoryParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  tournamentId: z.string().trim().min(1).max(191),
  categoryId: z.string().trim().min(1).max(191)
});

export const searchLeaguesQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const standingsQuerySchema = z
  .object({
    seasonId: z.string().trim().min(1).max(191).optional(),
    categoryId: z.string().trim().min(1).max(191).optional(),
    tournamentId: z.string().trim().min(1).max(191).optional(),
    search: z.string().trim().max(120).optional()
  })
  .strict();

export const createLeagueBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
    description: z.string().trim().max(2000).optional(),
    logoUrl: z.url({ protocol: /^https?$/ }).max(2048).optional(),
    visibility: LeagueVisibilityEnum.default("PUBLIC"),
    initialSeasonName: z.string().trim().min(1).max(80).optional(),
    defaultPointSchemeName: z.string().trim().min(1).max(120).optional(),
    defaultPointSchemeRules: pointSchemeRulesSchema.optional(),
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const renewLeagueBodySchema = z
  .object({
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const updateLeagueBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    logoUrl: z.url({ protocol: /^https?$/ }).max(2048).nullable().optional(),
    visibility: LeagueVisibilityEnum.optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const addLeagueMemberBodySchema = z
  .object({
    userId: z.string().trim().min(1).max(191).optional(),
    username: z.string().trim().min(1).max(60).optional(),
    role: LeagueMemberRoleEnum.default("ADMIN")
  })
  .strict()
  .refine((val) => Boolean(val.userId || val.username), {
    message: "Either userId or username is required."
  });

export const createSeasonBodySchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    isActive: z.boolean().default(true)
  })
  .strict();

export const updateSeasonBodySchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    isActive: z.boolean().optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const createCategoryBodySchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
    displayOrder: z.number().int().min(0).max(1000).default(0),
    awardsYearEndPrizes: z.boolean().default(true),
    matchFormat: LeagueMatchFormatEnum.default("SINGLES")
  })
  .strict();

export const updateCategoryBodySchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).optional(),
    awardsYearEndPrizes: z.boolean().optional(),
    matchFormat: LeagueMatchFormatEnum.optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const createPointSchemeBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    isDefault: z.boolean().default(false),
    rules: pointSchemeRulesSchema
  })
  .strict();

export const updatePointSchemeBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    isDefault: z.boolean().optional(),
    rules: pointSchemeRulesSchema.optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const listPlayersQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional()
  })
  .strict();

export const createPlayerBodySchema = z
  .object({
    displayName: z.string().trim().min(1).max(120),
    clubName: z.string().trim().max(120).optional(),
    affiliation: z.string().trim().max(120).optional(),
    countryCode: z.string().trim().min(2).max(8).optional(),
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    gender: LeaguePlayerGenderEnum.nullable().optional(),
    rating: z.number().int().min(0).max(9999).nullable().optional(),
    username: z.string().trim().min(1).max(32).nullable().optional()
  })
  .strict();

export const updatePlayerBodySchema = z
  .object({
    displayName: z.string().trim().min(1).max(120).optional(),
    clubName: z.string().trim().max(120).nullable().optional(),
    affiliation: z.string().trim().max(120).nullable().optional(),
    countryCode: z.string().trim().min(2).max(8).nullable().optional(),
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    gender: LeaguePlayerGenderEnum.nullable().optional(),
    rating: z.number().int().min(0).max(9999).nullable().optional(),
    username: z.string().trim().min(1).max(32).nullable().optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const inviteLeaguePlayerBodySchema = z
  .object({
    username: z.string().trim().min(1).max(32)
  })
  .strict();

export const inviteIdParamSchema = z.object({
  inviteId: z.string().trim().min(1).max(191)
});

export const listMyInvitesQuerySchema = z
  .object({
    status: z.enum(["PENDING", "ALL"]).default("PENDING")
  })
  .strict();

export const respondLeagueInviteBodySchema = z
  .object({
    action: LeagueInviteResponseActionEnum
  })
  .strict();

export const profileRankingsParamsSchema = z.object({
  username: z.string().trim().min(1).max(32)
});

export const mergePreviewQuerySchema = z
  .object({
    sourcePlayerId: z.string().trim().min(1).max(191),
    targetPlayerId: z.string().trim().min(1).max(191)
  })
  .strict();

export const mergePlayersBodySchema = z
  .object({
    sourcePlayerId: z.string().trim().min(1).max(191),
    targetPlayerId: z.string().trim().min(1).max(191),
    conflictResolution: MergeConflictResolutionEnum.default("KEEP_HIGHER_POINTS")
  })
  .strict();

export const createStageBodySchema = z
  .object({
    seasonId: z.string().trim().min(1).max(191),
    eventId: z.string().trim().min(1).max(191).optional(),
    stageNumber: z.number().int().min(1).max(999).optional(),
    name: z.string().trim().min(2).max(160),
    location: z.string().trim().max(160).optional(),
    startsAt: z.iso.datetime(),
    mode: TournamentModeEnum.default("MANUAL_RESULTS"),
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const updateStageBodySchema = z
  .object({
    stageNumber: z.number().int().min(1).max(999).nullable().optional(),
    name: z.string().trim().min(2).max(160).optional(),
    location: z.string().trim().max(160).nullable().optional(),
    startsAt: z.iso.datetime().optional(),
    status: TournamentStatusEnum.optional(),
    mode: TournamentModeEnum.optional(),
    eventId: z.string().trim().min(1).max(191).nullable().optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const stageResultInputRowSchema = z
  .object({
    leaguePlayerId: z.string().trim().min(1).max(191),
    partnerPlayerId: z.string().trim().min(1).max(191).nullable().optional(),
    placement: z.number().int().min(1).max(10_000),
    pointsAwarded: z.number().int().min(0).max(100_000).optional(),
    isWalkover: z.boolean().default(false)
  })
  .strict();

export const saveStageCategoryResultsBodySchema = z
  .object({
    status: TournamentCategoryEntryStatusEnum.default("ACTIVE"),
    pointSchemeSnapshot: pointSchemeRulesSchema,
    publishStage: z.boolean().default(true),
    results: z.array(stageResultInputRowSchema).max(512)
  })
  .strict();

// Response Schemas
export const leagueMemberSchema = z.object({
  id: z.string(),
  leagueId: z.string(),
  userId: z.string(),
  username: z.string().nullable(),
  fullName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  role: LeagueMemberRoleEnum,
  createdAt: z.date(),
  updatedAt: z.date()
});

export const leagueCategorySchema = z.object({
  id: z.string(),
  seasonId: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  displayOrder: z.number().int(),
  awardsYearEndPrizes: z.boolean(),
  matchFormat: LeagueMatchFormatEnum,
  createdAt: z.date(),
  updatedAt: z.date()
});

export const leagueSeasonSchema = z.object({
  id: z.string(),
  leagueId: z.string(),
  name: z.string(),
  isActive: z.boolean(),
  categories: z.array(leagueCategorySchema),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const leaguePointSchemeSchema = z.object({
  id: z.string(),
  leagueId: z.string(),
  name: z.string(),
  isDefault: z.boolean(),
  rules: pointSchemeRulesSchema,
  createdAt: z.date(),
  updatedAt: z.date()
});

export const leaguePlayerSchema = z.object({
  id: z.string(),
  leagueId: z.string(),
  displayName: z.string(),
  normalizedName: z.string(),
  clubName: z.string().nullable(),
  affiliation: z.string().nullable(),
  countryCode: z.string().nullable(),
  birthDate: z.string().nullable(),
  gender: LeaguePlayerGenderEnum.nullable(),
  rating: z.number().int().nullable(),
  userId: z.string().nullable(),
  linkStatus: LeaguePlayerLinkStatusEnum,
  linkedUsername: z.string().nullable(),
  linkedFullName: z.string().nullable(),
  linkedAvatarUrl: z.string().nullable(),
  pendingInviteId: z.string().nullable(),
  showOnProfile: z.boolean().default(true),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const leaguePlayerInviteSchema = z.object({
  id: z.string(),
  leagueId: z.string(),
  leagueSlug: z.string(),
  leagueName: z.string(),
  leagueLogoUrl: z.string().nullable(),
  leaguePlayerId: z.string(),
  playerDisplayName: z.string(),
  playerClubName: z.string().nullable(),
  invitedUserId: z.string(),
  invitedUsername: z.string().nullable(),
  invitedByUserId: z.string(),
  invitedByName: z.string().nullable(),
  status: LeaguePlayerInviteStatusEnum,
  respondedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const profileLeaguePodiumSchema = z.object({
  tournamentId: z.string(),
  stageNumber: z.number().int().nullable(),
  stageName: z.string(),
  startsAt: z.date(),
  categoryId: z.string(),
  categoryCode: z.string(),
  categoryName: z.string(),
  matchFormat: LeagueMatchFormatEnum,
  placement: z.number().int(),
  pointsAwarded: z.number().int(),
  partnerDisplayName: z.string().nullable()
});

export const profileLeagueStandingCardSchema = z.object({
  leagueId: z.string(),
  leagueSlug: z.string(),
  leagueName: z.string(),
  leagueLogoUrl: z.string().nullable(),
  seasonId: z.string(),
  seasonName: z.string(),
  leaguePlayerId: z.string(),
  playerDisplayName: z.string(),
  categoryId: z.string(),
  categoryCode: z.string(),
  categoryName: z.string(),
  matchFormat: LeagueMatchFormatEnum,
  awardsYearEndPrizes: z.boolean(),
  rank: z.number().int(),
  isTied: z.boolean(),
  totalPoints: z.number().int(),
  stagesAttended: z.number().int(),
  partnerNames: z.array(z.string()),
  recentPodiums: z.array(profileLeaguePodiumSchema),
  showOnProfile: z.boolean()
});

export const profileLeagueRankingsResponseSchema = z.object({
  username: z.string(),
  canManageVisibility: z.boolean(),
  items: z.array(profileLeagueStandingCardSchema)
});

export const updateLeagueProfileLinkVisibilityParamsSchema = z
  .object({
    leaguePlayerId: z.string().trim().min(1)
  })
  .strict();

export const updateLeagueProfileLinkVisibilityBodySchema = z
  .object({
    showOnProfile: z.boolean()
  })
  .strict();

export const leaguePlayerWithHintsSchema = leaguePlayerSchema.extend({
  potentialDuplicates: z.array(
    z.object({
      id: z.string(),
      displayName: z.string(),
      clubName: z.string().nullable()
    })
  )
});

export const tournamentCategoryEntrySummarySchema = z.object({
  id: z.string(),
  tournamentId: z.string(),
  categoryId: z.string(),
  status: TournamentCategoryEntryStatusEnum,
  pointSchemeSnapshot: pointSchemeRulesSchema,
  resultsCount: z.number().int().nonnegative(),
  updatedAt: z.date()
});

export const tournamentStageSchema = z.object({
  id: z.string(),
  leagueId: z.string().nullable(),
  seasonId: z.string().nullable(),
  eventId: z.string().nullable(),
  createdById: z.string(),
  stageNumber: z.number().int().nullable(),
  name: z.string(),
  location: z.string().nullable(),
  startsAt: z.date(),
  status: TournamentStatusEnum,
  mode: TournamentModeEnum,
  categoryEntries: z.array(tournamentCategoryEntrySummarySchema),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const tournamentResultSchema = z.object({
  id: z.string(),
  tournamentCategoryEntryId: z.string(),
  leaguePlayerId: z.string(),
  leaguePlayerName: z.string(),
  leaguePlayerClubName: z.string().nullable(),
  partnerPlayerId: z.string().nullable(),
  partnerPlayerName: z.string().nullable(),
  partnerPlayerClubName: z.string().nullable(),
  placement: z.number().int(),
  pointsAwarded: z.number().int(),
  isWalkover: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const stageCategoryEntryDetailSchema = z.object({
  id: z.string(),
  tournamentId: z.string(),
  categoryId: z.string(),
  status: TournamentCategoryEntryStatusEnum,
  pointSchemeSnapshot: pointSchemeRulesSchema,
  results: z.array(tournamentResultSchema)
});

export const leagueSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  logoUrl: z.string().nullable(),
  ownerId: z.string(),
  visibility: LeagueVisibilityEnum,
  monthlyCoinCost: z.number().int().nonnegative(),
  billingStatus: LeagueBillingStatusEnum,
  billingExpiresAt: z.date().nullable(),
  seasonsCount: z.number().int().nonnegative(),
  stagesCount: z.number().int().nonnegative(),
  playersCount: z.number().int().nonnegative(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const leagueDetailSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  logoUrl: z.string().nullable(),
  ownerId: z.string(),
  visibility: LeagueVisibilityEnum,
  monthlyCoinCost: z.number().int().nonnegative(),
  billingStatus: LeagueBillingStatusEnum,
  lastBilledAt: z.date().nullable(),
  billingExpiresAt: z.date().nullable(),
  canManage: z.boolean(),
  seasons: z.array(leagueSeasonSchema),
  pointSchemes: z.array(leaguePointSchemeSchema),
  stages: z.array(tournamentStageSchema),
  members: z.array(leagueMemberSchema),
  playersCount: z.number().int().nonnegative(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const standingsResponseSchema = z.object({
  leagueId: z.string(),
  leagueSlug: z.string(),
  seasonId: z.string().nullable(),
  seasonName: z.string().nullable(),
  category: leagueCategorySchema.nullable(),
  viewMode: z.enum(["SEASON", "STAGE"]),
  tournamentId: z.string().nullable(),
  entryStatus: TournamentCategoryEntryStatusEnum.nullable(),
  stages: z.array(
    z.object({
      tournamentId: z.string(),
      stageNumber: z.number().int().nullable(),
      name: z.string(),
      startsAt: z.date(),
      status: TournamentStatusEnum,
      entryStatus: TournamentCategoryEntryStatusEnum.nullable()
    })
  ),
  podium: z.array(
    z.object({
      rank: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      entries: z.array(
        z.object({
          playerId: z.string(),
          displayName: z.string(),
          clubName: z.string().nullable(),
          linkedUserId: z.string().nullable().optional(),
          avatarUrl: z.string().nullable().optional(),
          partnerPlayerId: z.string().nullable(),
          partnerDisplayName: z.string().nullable(),
          partnerClubName: z.string().nullable(),
          partnerLinkedUserId: z.string().nullable().optional(),
          partnerAvatarUrl: z.string().nullable().optional(),
          partnerNames: z.array(z.string()),
          placement: z.number().int(),
          points: z.number().int()
        })
      )
    })
  ),
  rows: z.array(
    z.object({
      rank: z.number().int(),
      isTied: z.boolean(),
      playerId: z.string(),
      displayName: z.string(),
      clubName: z.string().nullable(),
      linkedUserId: z.string().nullable().optional(),
      avatarUrl: z.string().nullable().optional(),
      partnerPlayerId: z.string().nullable(),
      partnerDisplayName: z.string().nullable(),
      partnerClubName: z.string().nullable(),
      partnerLinkedUserId: z.string().nullable().optional(),
      partnerAvatarUrl: z.string().nullable().optional(),
      partnerNames: z.array(z.string()),
      totalPoints: z.number().int(),
      highestStagePoints: z.number().int(),
      firstPlaceCount: z.number().int(),
      stagesAttended: z.number().int(),
      matchesSearch: z.boolean(),
      stageBreakdown: z.array(
        z.object({
          tournamentId: z.string(),
          stageNumber: z.number().int().nullable(),
          stageName: z.string(),
          placement: z.number().int(),
          pointsAwarded: z.number().int(),
          partnerPlayerId: z.string().nullable(),
          partnerDisplayName: z.string().nullable()
        })
      )
    })
  )
});

export const mergePreviewResponseSchema = z.object({
  sourcePlayer: leaguePlayerSchema,
  targetPlayer: leaguePlayerSchema,
  sourceResultCount: z.number().int().nonnegative(),
  targetResultCount: z.number().int().nonnegative(),
  conflicts: z.array(
    z.object({
      tournamentCategoryEntryId: z.string(),
      tournamentId: z.string(),
      tournamentName: z.string(),
      stageNumber: z.number().int().nullable(),
      categoryId: z.string(),
      categoryName: z.string(),
      sourcePlacement: z.number().int(),
      sourcePoints: z.number().int(),
      targetPlacement: z.number().int(),
      targetPoints: z.number().int(),
      sourceRole: z.enum(["PRIMARY", "PARTNER"]),
      targetRole: z.enum(["PRIMARY", "PARTNER"])
    })
  )
});

export const mergeResultResponseSchema = z.object({
  mergedIntoPlayer: leaguePlayerSchema,
  deletedPlayerId: z.string(),
  reassignedCount: z.number().int().nonnegative(),
  resolvedConflictsCount: z.number().int().nonnegative()
});

const standardErrorResponses = {
  400: errorResponseSchema,
  401: errorResponseSchema,
  403: errorResponseSchema,
  404: errorResponseSchema,
  409: errorResponseSchema,
  500: errorResponseSchema
};

export const searchLeaguesRouteSchema = {
  tags: ["leagues"],
  summary: "Search public leagues",
  headers: localeHeaderSchema,
  querystring: searchLeaguesQuerySchema,
  response: {
    200: z.object({
      items: z.array(leagueSummarySchema),
      page: z.number().int(),
      limit: z.number().int(),
      total: z.number().int()
    }),
    400: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const listMyLeaguesRouteSchema = {
  tags: ["leagues"],
  summary: "List leagues owned or managed by the authenticated user",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  response: {
    200: z.object({
      items: z.array(leagueSummarySchema)
    }),
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getLeagueRouteSchema = {
  tags: ["leagues"],
  summary: "Get league details by slug or id",
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueSlugOrIdParamSchema,
  response: {
    200: leagueDetailSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getLeagueStandingsRouteSchema = {
  tags: ["leagues"],
  summary: "Get dynamic league season or stage standings and podium",
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueSlugOrIdParamSchema,
  querystring: standingsQuerySchema,
  response: {
    200: standingsResponseSchema,
    400: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const createLeagueRouteSchema = {
  tags: ["leagues"],
  summary: "Create a league (charges 200 coins for 30 days via WalletService)",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  body: createLeagueBodySchema,
  response: {
    201: leagueDetailSchema,
    ...standardErrorResponses,
    402: errorResponseSchema
  }
};

export const renewLeagueRouteSchema = {
  tags: ["leagues"],
  summary: "Renew league active billing period for 30 days (charges 200 coins)",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  body: renewLeagueBodySchema,
  response: {
    200: leagueDetailSchema,
    ...standardErrorResponses,
    402: errorResponseSchema
  }
};

export const updateLeagueRouteSchema = {
  tags: ["leagues"],
  summary: "Update league settings",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  body: updateLeagueBodySchema,
  response: {
    200: leagueDetailSchema,
    ...standardErrorResponses
  }
};

export const addLeagueMemberRouteSchema = {
  tags: ["leagues"],
  summary: "Add or update an organizer member on a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  body: addLeagueMemberBodySchema,
  response: {
    201: leagueMemberSchema,
    ...standardErrorResponses
  }
};

export const removeLeagueMemberRouteSchema = {
  tags: ["leagues"],
  summary: "Remove an organizer member from a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueMemberParamsSchema,
  response: {
    204: z.undefined(),
    ...standardErrorResponses
  }
};

export const listLeagueManagersRouteSchema = {
  tags: ["leagues"],
  security: [{ bearerAuth: [] }],
  params: leagueIdParamSchema,
  response: { 200: z.array(leagueMemberSchema), ...standardErrorResponses }
};

export const createSeasonRouteSchema = {
  tags: ["leagues"],
  summary: "Create a season in a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  body: createSeasonBodySchema,
  response: {
    201: leagueSeasonSchema,
    ...standardErrorResponses
  }
};

export const updateSeasonRouteSchema = {
  tags: ["leagues"],
  summary: "Update a season in a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueSeasonParamsSchema,
  body: updateSeasonBodySchema,
  response: {
    200: leagueSeasonSchema,
    ...standardErrorResponses
  }
};

export const createCategoryRouteSchema = {
  tags: ["leagues"],
  summary: "Create a category in a league season",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueSeasonParamsSchema,
  body: createCategoryBodySchema,
  response: {
    201: leagueCategorySchema,
    ...standardErrorResponses
  }
};

export const updateCategoryRouteSchema = {
  tags: ["leagues"],
  summary: "Update a league season category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueCategoryParamsSchema,
  body: updateCategoryBodySchema,
  response: {
    200: leagueCategorySchema,
    ...standardErrorResponses
  }
};

export const deleteCategoryRouteSchema = {
  tags: ["leagues"],
  summary: "Delete a league season category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueCategoryParamsSchema,
  response: {
    204: z.undefined(),
    ...standardErrorResponses
  }
};

export const createPointSchemeRouteSchema = {
  tags: ["leagues"],
  summary: "Create a reusable point scheme in a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  body: createPointSchemeBodySchema,
  response: {
    201: leaguePointSchemeSchema,
    ...standardErrorResponses
  }
};

export const updatePointSchemeRouteSchema = {
  tags: ["leagues"],
  summary: "Update a point scheme in a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leaguePointSchemeParamsSchema,
  body: updatePointSchemeBodySchema,
  response: {
    200: leaguePointSchemeSchema,
    ...standardErrorResponses
  }
};

export const listPlayersRouteSchema = {
  tags: ["leagues"],
  summary: "List canonical roster players in a league with deduplication hints",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  querystring: listPlayersQuerySchema,
  response: {
    200: z.object({
      items: z.array(leaguePlayerWithHintsSchema)
    }),
    ...standardErrorResponses
  }
};

export const createPlayerRouteSchema = {
  tags: ["leagues"],
  summary: "Create a canonical roster player in a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  body: createPlayerBodySchema,
  response: {
    201: leaguePlayerSchema,
    ...standardErrorResponses
  }
};

export const updatePlayerRouteSchema = {
  tags: ["leagues"],
  summary: "Update a canonical roster player in a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leaguePlayerParamsSchema,
  body: updatePlayerBodySchema,
  response: {
    200: leaguePlayerSchema,
    ...standardErrorResponses
  }
};

export const mergePreviewRouteSchema = {
  tags: ["leagues"],
  summary: "Preview player merge conflicts before merging two canonical players",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  querystring: mergePreviewQuerySchema,
  response: {
    200: mergePreviewResponseSchema,
    ...standardErrorResponses
  }
};

export const mergePlayersRouteSchema = {
  tags: ["leagues"],
  summary: "Merge duplicate canonical players with automatic conflict resolution",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  body: mergePlayersBodySchema,
  response: {
    200: mergeResultResponseSchema,
    ...standardErrorResponses
  }
};

export const createStageRouteSchema = {
  tags: ["leagues"],
  summary: "Create a tournament stage in a league (charges 100 coins via WalletService)",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  body: createStageBodySchema,
  response: {
    201: tournamentStageSchema,
    ...standardErrorResponses,
    402: errorResponseSchema
  }
};

export const updateStageRouteSchema = {
  tags: ["leagues"],
  summary: "Update a tournament stage in a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageParamsSchema,
  body: updateStageBodySchema,
  response: {
    200: tournamentStageSchema,
    ...standardErrorResponses
  }
};

export const getStageCategoryResultsRouteSchema = {
  tags: ["leagues"],
  summary: "Get manual results and point scheme snapshot for a stage category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageCategoryParamsSchema,
  response: {
    200: stageCategoryEntryDetailSchema,
    ...standardErrorResponses
  }
};

export const saveStageCategoryResultsRouteSchema = {
  tags: ["leagues"],
  summary: "Save and optionally publish manual results for a stage category",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageCategoryParamsSchema,
  body: saveStageCategoryResultsBodySchema,
  response: {
    200: stageCategoryEntryDetailSchema,
    ...standardErrorResponses
  }
};

export const inviteLeaguePlayerRouteSchema = {
  tags: ["leagues"],
  summary: "Invite a registered Rallies user to link with a canonical league player",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leaguePlayerParamsSchema,
  body: inviteLeaguePlayerBodySchema,
  response: {
    201: z.object({
      player: leaguePlayerSchema,
      invite: leaguePlayerInviteSchema
    }),
    ...standardErrorResponses
  }
};

export const unlinkLeaguePlayerRouteSchema = {
  tags: ["leagues"],
  summary: "Unlink a canonical league player from its Rallies user and cancel pending invites",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leaguePlayerParamsSchema,
  response: {
    200: leaguePlayerSchema,
    ...standardErrorResponses
  }
};

export const listMyLeagueInvitesRouteSchema = {
  tags: ["leagues"],
  summary: "List league player link invitations for the authenticated user",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  querystring: listMyInvitesQuerySchema,
  response: {
    200: z.object({
      items: z.array(leaguePlayerInviteSchema)
    }),
    ...standardErrorResponses
  }
};

export const respondLeagueInviteRouteSchema = {
  tags: ["leagues"],
  summary: "Accept or decline a league player link invitation",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: inviteIdParamSchema,
  body: respondLeagueInviteBodySchema,
  response: {
    200: z.object({
      invite: leaguePlayerInviteSchema,
      player: leaguePlayerSchema
    }),
    ...standardErrorResponses
  }
};

export const deleteEntityResponseSchema = z.object({
  deleted: z.literal(true),
  id: z.string()
});

export const deleteLeagueRouteSchema = {
  tags: ["leagues"],
  summary: "Delete a league and all its seasons, categories, stages, and unlinked data",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueIdParamSchema,
  response: {
    200: deleteEntityResponseSchema,
    ...standardErrorResponses
  }
};

export const deleteSeasonRouteSchema = {
  tags: ["leagues"],
  summary: "Delete a league season and its stages/categories",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueSeasonParamsSchema,
  response: {
    200: deleteEntityResponseSchema,
    ...standardErrorResponses
  }
};

export const deleteStageRouteSchema = {
  tags: ["leagues"],
  summary: "Delete a tournament stage from a league",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leagueStageParamsSchema,
  response: {
    200: deleteEntityResponseSchema,
    ...standardErrorResponses
  }
};

export const deletePlayerRouteSchema = {
  tags: ["leagues"],
  summary: "Delete an unlinked player from the league roster",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: leaguePlayerParamsSchema,
  response: {
    200: deleteEntityResponseSchema,
    ...standardErrorResponses
  }
};

export const getProfileLeagueRankingsRouteSchema = {
  tags: ["leagues"],
  summary: "Get verified league rankings and podium finishes for a player profile",
  headers: leagueAuthenticatedHeadersSchema,
  params: profileRankingsParamsSchema,
  response: {
    200: profileLeagueRankingsResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const updateLeagueProfileLinkVisibilityRouteSchema = {
  tags: ["leagues"],
  summary: "Show or hide a linked league entry on the authenticated user's public profile",
  security: [{ bearerAuth: [] }],
  headers: leagueAuthenticatedHeadersSchema,
  params: updateLeagueProfileLinkVisibilityParamsSchema,
  body: updateLeagueProfileLinkVisibilityBodySchema,
  response: {
    200: leaguePlayerSchema,
    ...standardErrorResponses
  }
};
