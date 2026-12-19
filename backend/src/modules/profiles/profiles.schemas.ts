import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import { supportedLocales } from "../../shared/i18n/locale-context.js";
import {
  DOMINANT_HANDS,
  GRIP_STYLES,
  PLAY_STYLES,
  PROFILE_STATUSES,
  PROFILE_VISIBILITIES,
  RATING_SYSTEMS,
  RESULT_PLACEMENTS
} from "./profiles.types.js";

const instagramHandleSchema = z
  .string()
  .trim()
  .regex(/^@?[a-zA-Z0-9](?:[a-zA-Z0-9._]{0,28}[a-zA-Z0-9])?$/)
  .refine((value) => !value.includes(".."), {
    message: "Invalid Instagram handle."
  });

const profileFields = {
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/),
  fullName: z.string().trim().min(1).max(240),
  city: z.string().trim().min(1).max(120),
  state: z.string().trim().min(1).max(120),
  country: z.string().trim().min(1).max(120),
  instagramUrl: z.union([
    z
      .url({
        protocol: /^https?$/,
        hostname: /^(www\.)?(instagram\.com|instagr\.am)$/i
      })
      .max(2048),
    instagramHandleSchema
  ]),
  description: z.string().trim().max(2000),
  preferredLocale: z.enum(supportedLocales),
  visibility: z.enum(PROFILE_VISIBILITIES),
  gripStyle: z.enum(GRIP_STYLES),
  dominantHand: z.enum(DOMINANT_HANDS),
  playStyle: z.enum(PLAY_STYLES),
  category: z.string().trim().min(1).max(80),
  hasNoRating: z.boolean(),
  autoImportTournamentResults: z.boolean(),
  showClubsOnProfile: z.boolean()
};

export const profileRatingInputSchema = z
  .object({
    system: z.enum(RATING_SYSTEMS),
    customSystemName: z.string().trim().min(1).max(60).nullable().optional(),
    points: z.coerce.number().int().min(0).max(100000)
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.system === "OTHER" && !value.customSystemName?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "customSystemName is required when system is OTHER.",
        path: ["customSystemName"]
      });
    }
  });

export const profileResultInputSchema = z
  .object({
    placement: z.enum(RESULT_PLACEMENTS),
    tournamentName: z.string().trim().min(2).max(160),
    category: z.string().trim().max(80).nullable().optional(),
    year: z.coerce.number().int().min(1950).max(2100),
    count: z.coerce.number().int().min(1).max(99).default(1)
  })
  .strict();

const validateRatingsConsistency = (
  value: {
    hasNoRating?: boolean | undefined;
    ratings?: Array<unknown> | undefined;
  },
  ctx: z.RefinementCtx
) => {
  if (
    value.hasNoRating === true &&
    value.ratings !== undefined &&
    value.ratings.length > 0
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "ratings must be empty when hasNoRating is true.",
      path: ["ratings"]
    });
  }
};

export const profileAuthenticatedHeadersSchema = localeHeaderSchema.extend({
  authorization: z.string().min(1).optional()
});

export const createProfileBodySchema = z
  .object({
    username: profileFields.username,
    fullName: profileFields.fullName.nullable().optional(),
    city: profileFields.city.optional(),
    state: profileFields.state.optional(),
    country: profileFields.country,
    instagramUrl: profileFields.instagramUrl.optional(),
    description: profileFields.description.optional(),
    preferredLocale: profileFields.preferredLocale.optional(),
    visibility: profileFields.visibility.optional(),
    gripStyle: profileFields.gripStyle.nullable().optional(),
    dominantHand: profileFields.dominantHand.nullable().optional(),
    playStyle: profileFields.playStyle.nullable().optional(),
    category: profileFields.category.nullable().optional(),
    hasNoRating: profileFields.hasNoRating.optional(),
    autoImportTournamentResults: profileFields.autoImportTournamentResults.optional(),
    showClubsOnProfile: profileFields.showClubsOnProfile.optional(),
    ratings: z.array(profileRatingInputSchema).max(10).optional(),
    bestResults: z.array(profileResultInputSchema).max(30).optional()
  })
  .strict()
  .superRefine(validateRatingsConsistency);

export const updateProfileBodySchema = z
  .object({
    username: profileFields.username.optional(),
    fullName: profileFields.fullName.nullable().optional(),
    city: profileFields.city.nullable().optional(),
    state: profileFields.state.nullable().optional(),
    country: profileFields.country.optional(),
    instagramUrl: profileFields.instagramUrl.nullable().optional(),
    description: profileFields.description.nullable().optional(),
    preferredLocale: profileFields.preferredLocale.optional(),
    visibility: profileFields.visibility.optional(),
    gripStyle: profileFields.gripStyle.nullable().optional(),
    dominantHand: profileFields.dominantHand.nullable().optional(),
    playStyle: profileFields.playStyle.nullable().optional(),
    category: profileFields.category.nullable().optional(),
    hasNoRating: profileFields.hasNoRating.optional(),
    autoImportTournamentResults: profileFields.autoImportTournamentResults.optional(),
    showClubsOnProfile: profileFields.showClubsOnProfile.optional(),
    ratings: z.array(profileRatingInputSchema).max(10).optional(),
    bestResults: z.array(profileResultInputSchema).max(30).optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  })
  .superRefine(validateRatingsConsistency);

export const publicProfileParamsSchema = z.object({
  username: profileFields.username
});

export const searchProfilesQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    excludeSelf: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional()
  })
  .strict();

export const usernameAvailabilityQuerySchema = z
  .object({
    username: profileFields.username
  })
  .strict();

export const profileRatingResponseSchema = z.object({
  id: z.string(),
  system: z.enum(RATING_SYSTEMS),
  customSystemName: z.string().nullable(),
  points: z.number().int()
});

export const profileResultResponseSchema = z.object({
  id: z.string(),
  placement: z.enum(RESULT_PLACEMENTS),
  tournamentName: z.string(),
  category: z.string().nullable(),
  year: z.number().int(),
  count: z.number().int()
});

export const ownProfileResponseSchema = z.object({
  userId: z.string(),
  username: z.string(),
  fullName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  country: z.string(),
  instagramUrl: z.string().nullable(),
  description: z.string().nullable(),
  preferredLocale: z.enum(supportedLocales),
  status: z.enum(PROFILE_STATUSES),
  visibility: z.enum(PROFILE_VISIBILITIES),
  gripStyle: z.enum(GRIP_STYLES).nullable(),
  dominantHand: z.enum(DOMINANT_HANDS).nullable(),
  playStyle: z.enum(PLAY_STYLES).nullable(),
  category: z.string().nullable(),
  hasNoRating: z.boolean(),
  autoImportTournamentResults: z.boolean(),
  showClubsOnProfile: z.boolean(),
  ratings: z.array(profileRatingResponseSchema),
  bestResults: z.array(profileResultResponseSchema),
  completionRewardGrantedAt: z.date().nullable(),
  isPlayerCardComplete: z.boolean(),
  followersCount: z.number().int().nonnegative(),
  followingCount: z.number().int().nonnegative(),
  coinsAwardedNow: z.number().int().optional(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const publicProfileResponseSchema = z.object({
  username: z.string(),
  fullName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  country: z.string(),
  instagramUrl: z.string().nullable(),
  description: z.string().nullable(),
  visibility: z.enum(PROFILE_VISIBILITIES),
  gripStyle: z.enum(GRIP_STYLES).nullable(),
  dominantHand: z.enum(DOMINANT_HANDS).nullable(),
  playStyle: z.enum(PLAY_STYLES).nullable(),
  category: z.string().nullable(),
  hasNoRating: z.boolean(),
  ratings: z.array(profileRatingResponseSchema),
  bestResults: z.array(profileResultResponseSchema),
  followersCount: z.number().int().nonnegative(),
  followingCount: z.number().int().nonnegative(),
  isFollowing: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const followListItemSchema = z.object({
  username: z.string(),
  fullName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  isFollowing: z.boolean(),
  isSelf: z.boolean(),
  followedAt: z.date()
});

export const followListResponseSchema = z.object({
  items: z.array(followListItemSchema),
  total: z.number().int().nonnegative()
});

export const followMutationResponseSchema = z.object({
  following: z.boolean(),
  followersCount: z.number().int().nonnegative(),
  followingCount: z.number().int().nonnegative()
});

export const removeFollowerResponseSchema = z.object({
  removed: z.boolean(),
  followersCount: z.number().int().nonnegative(),
  followingCount: z.number().int().nonnegative()
});

export const publicProfileDirectoryItemSchema = z.object({
  username: z.string(),
  fullName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  country: z.string(),
  gripStyle: z.enum(GRIP_STYLES).nullable(),
  dominantHand: z.enum(DOMINANT_HANDS).nullable(),
  playStyle: z.enum(PLAY_STYLES).nullable(),
  category: z.string().nullable(),
  hasNoRating: z.boolean(),
  ratings: z.array(profileRatingResponseSchema),
  topResult: profileResultResponseSchema.nullable()
});

export const searchProfilesResponseSchema = z.object({
  items: z.array(publicProfileDirectoryItemSchema),
  pagination: z.object({
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    total: z.number().int().min(0),
    totalPages: z.number().int().min(0)
  })
});

export const usernameAvailabilityResponseSchema = z.object({
  username: z.string(),
  available: z.boolean(),
  isCurrent: z.boolean()
});

const protectedProfilesRouteBaseSchema = {
  tags: ["profiles"],
  headers: profileAuthenticatedHeadersSchema,
  security: [{ bearerAuth: [] }]
};

export const searchProfilesRouteSchema = {
  tags: ["profiles"],
  headers: profileAuthenticatedHeadersSchema,
  summary: "List and search public player profiles",
  description:
    "Returns active profiles whose visibility is PUBLIC, searchable by player name or username.",
  querystring: searchProfilesQuerySchema,
  response: {
    200: searchProfilesResponseSchema,
    400: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const usernameAvailabilityRouteSchema = {
  tags: ["profiles"],
  headers: profileAuthenticatedHeadersSchema,
  summary: "Check if a profile username is available",
  querystring: usernameAvailabilityQuerySchema,
  response: {
    200: usernameAvailabilityResponseSchema,
    400: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const createProfileRouteSchema = {
  ...protectedProfilesRouteBaseSchema,
  summary: "Create or complete the authenticated user profile",
  description:
    "Creates the authenticated user's profile using a verified Clerk Bearer JWT.",
  body: createProfileBodySchema,
  response: {
    201: ownProfileResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const updateOwnProfileRouteSchema = {
  ...protectedProfilesRouteBaseSchema,
  summary: "Update the authenticated user's profile",
  description:
    "Updates the authenticated user's own profile using a verified Clerk Bearer JWT.",
  body: updateProfileBodySchema,
  response: {
    200: ownProfileResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const updateProfileByUsernameRouteSchema = {
  ...protectedProfilesRouteBaseSchema,
  summary: "Update a user profile by username (owner or platform admin)",
  description:
    "Updates a player profile when requested by the profile owner or a platform administrator.",
  params: publicProfileParamsSchema,
  body: updateProfileBodySchema,
  response: {
    200: ownProfileResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getOwnProfileRouteSchema = {
  ...protectedProfilesRouteBaseSchema,
  summary: "Get the authenticated user's profile",
  description:
    "Returns the authenticated user's profile, including private module fields, using a verified Clerk Bearer JWT.",
  response: {
    200: ownProfileResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getPublicProfileRouteSchema = {
  tags: ["profiles"],
  headers: profileAuthenticatedHeadersSchema,
  summary: "Get a profile by username",
  description:
    "Returns the profile projection for an active profile by username, enforcing PUBLIC vs CLUB_MATES visibility.",
  params: publicProfileParamsSchema,
  response: {
    200: publicProfileResponseSchema,
    400: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const followProfileRouteSchema = {
  ...protectedProfilesRouteBaseSchema,
  summary: "Follow a player profile",
  params: publicProfileParamsSchema,
  response: {
    200: followMutationResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const unfollowProfileRouteSchema = {
  ...protectedProfilesRouteBaseSchema,
  summary: "Unfollow a player profile",
  params: publicProfileParamsSchema,
  response: {
    200: followMutationResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const removeFollowerRouteSchema = {
  ...protectedProfilesRouteBaseSchema,
  summary: "Remove a follower from the authenticated user's profile",
  params: publicProfileParamsSchema,
  response: {
    200: removeFollowerResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const listProfileFollowersRouteSchema = {
  tags: ["profiles"],
  headers: profileAuthenticatedHeadersSchema,
  summary: "List followers for a player profile",
  params: publicProfileParamsSchema,
  response: {
    200: followListResponseSchema,
    400: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const listProfileFollowingRouteSchema = {
  tags: ["profiles"],
  headers: profileAuthenticatedHeadersSchema,
  summary: "List profiles followed by a player",
  params: publicProfileParamsSchema,
  response: {
    200: followListResponseSchema,
    400: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};
