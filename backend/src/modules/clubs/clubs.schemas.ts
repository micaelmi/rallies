import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import {
  CLUB_MEMBERSHIP_ACTIONS,
  CLUB_MEMBER_ROLES,
  CLUB_MEMBER_STATUSES,
  CLUB_STATUSES,
  CLUB_TIERS
} from "./clubs.types.js";

export const clubAuthenticatedHeadersSchema = localeHeaderSchema.extend({
  authorization: z.string().min(1).optional()
});

export const ClubMemberRoleEnum = z.enum(CLUB_MEMBER_ROLES);
export const ClubMemberStatusEnum = z.enum(CLUB_MEMBER_STATUSES);
export const ClubStatusEnum = z.enum(CLUB_STATUSES);
export const ClubTierEnum = z.enum(CLUB_TIERS);

export const createClubRequestSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
    description: z.string().trim().min(1).max(4000),
    logoUrl: z.url({ protocol: /^https?$/ }).max(2048).optional(),
    backgroundImageUrl: z.url({ protocol: /^https?$/ }).max(2048).optional(),
    backgroundColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    email: z.email().max(320),
    phone: z.string().trim().min(1).max(30).optional(),
    instagramUrl: z.url({ protocol: /^https?$/ }).max(2048).optional(),
    otherContacts: z.string().trim().max(1000).optional(),
    pricesDescription: z.string().trim().max(2000).optional(),
    trainingTimes: z.string().trim().max(4000).optional(),
    country: z.string().trim().min(1).max(120),
    cep: z.string().trim().max(20).optional(),
    state: z.string().trim().min(1).max(120).optional(),
    city: z.string().trim().min(1).max(120).optional(),
    address: z.string().trim().min(1).max(255),
    addressComplement: z.string().trim().max(160).optional(),
    mapsUrl: z.url({ protocol: /^https?$/ }).max(2048).optional(),
    tier: ClubTierEnum.default("FREE"),
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const searchClubsQuerySchema = z
  .object({
    location: z.string().trim().min(1).max(120).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const clubIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(191)
});

export const clubMemberParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  userId: z.string().trim().min(1).max(191)
});

export const updateClubBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(1).max(4000).optional(),
    logoUrl: z.url({ protocol: /^https?$/ }).max(2048).nullable().optional(),
    backgroundImageUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable()
      .optional(),
    backgroundColorHex: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .nullable()
      .optional(),
    email: z.email().max(320).optional(),
    phone: z.string().trim().min(1).max(30).nullable().optional(),
    instagramUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable()
      .optional(),
    otherContacts: z.string().trim().max(1000).nullable().optional(),
    pricesDescription: z.string().trim().max(2000).nullable().optional(),
    trainingTimes: z.string().trim().max(4000).nullable().optional(),
    country: z.string().trim().min(1).max(120).optional(),
    cep: z.string().trim().max(20).nullable().optional(),
    state: z.string().trim().min(1).max(120).nullable().optional(),
    city: z.string().trim().min(1).max(120).nullable().optional(),
    address: z.string().trim().min(1).max(255).optional(),
    addressComplement: z.string().trim().max(160).nullable().optional(),
    mapsUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable()
      .optional(),
    maxMembers: z.number().int().positive().max(10000).nullable().optional(),
    tier: ClubTierEnum.optional(),
    status: ClubStatusEnum.optional(),
    idempotencyKey: z.uuid({ version: "v4" }).optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const updateClubMemberBodySchema = z
  .object({
    action: z.enum(CLUB_MEMBERSHIP_ACTIONS).optional(),
    role: ClubMemberRoleEnum.optional(),
    status: ClubMemberStatusEnum.optional()
  })
  .strict()
  .refine(
    (value) =>
      value.action !== undefined ||
      value.role !== undefined ||
      value.status !== undefined,
    {
      message: "At least one of action, role, or status must be provided."
    }
  );

export const clubMemberViewSchema = z.object({
  id: z.string(),
  clubId: z.string(),
  userId: z.string(),
  username: z.string().nullable(),
  fullName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  role: ClubMemberRoleEnum,
  status: ClubMemberStatusEnum,
  showOnProfile: z.boolean().default(true),
  joinedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const clubSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  logoUrl: z.string().nullable(),
  backgroundImageUrl: z.string().nullable(),
  backgroundColorHex: z.string().nullable(),
  country: z.string(),
  state: z.string().nullable(),
  city: z.string().nullable(),
  address: z.string(),
  ownerId: z.string(),
  status: ClubStatusEnum,
  tier: ClubTierEnum,
  pendingTier: ClubTierEnum.nullable(),
  maxMembers: z.number().int().positive().nullable(),
  monthlyCoinCost: z.number().int().nonnegative(),
  memberCount: z.number().int().nonnegative(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const clubDetailResponseSchema = clubSummarySchema.extend({
  email: z.string(),
  phone: z.string().nullable(),
  instagramUrl: z.string().nullable(),
  otherContacts: z.string().nullable(),
  pricesDescription: z.string().nullable(),
  trainingTimes: z.string().nullable(),
  cep: z.string().nullable(),
  addressComplement: z.string().nullable(),
  mapsUrl: z.string().nullable(),
  lastBilledAt: z.date().nullable(),
  nextBillingAt: z.date().nullable(),
  members: z.array(clubMemberViewSchema)
});

export const searchClubsResponseSchema = z.object({
  items: z.array(clubSummarySchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative()
});

export const ownedClubsResponseSchema = z.object({
  items: z.array(clubDetailResponseSchema)
});

export const myClubMembershipSummarySchema = clubSummarySchema.extend({
  myRole: ClubMemberRoleEnum,
  joinedAt: z.date().nullable()
});

export const myClubMembershipsResponseSchema = z.object({
  items: z.array(myClubMembershipSummarySchema)
});

export const profileClubsParamsSchema = z
  .object({
    username: z.string().trim().min(1).max(40)
  })
  .strict();

export const updateMyClubVisibilityParamsSchema = z
  .object({
    clubId: z.string().trim().min(1).max(191)
  })
  .strict();

export const updateMyClubVisibilityBodySchema = z
  .object({
    showOnProfile: z.boolean()
  })
  .strict();

export const profileClubMembershipSchema = z.object({
  clubId: z.string(),
  clubSlug: z.string(),
  clubName: z.string(),
  clubLogoUrl: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  country: z.string(),
  role: ClubMemberRoleEnum,
  joinedAt: z.date().nullable(),
  showOnProfile: z.boolean()
});

export const profileClubsResponseSchema = z.object({
  username: z.string(),
  showClubsOnProfile: z.boolean(),
  canManageVisibility: z.boolean(),
  items: z.array(profileClubMembershipSchema)
});

const protectedClubsRouteBaseSchema = {
  tags: ["clubs"],
  headers: clubAuthenticatedHeadersSchema,
  security: [{ bearerAuth: [] }]
};

export const listOwnedClubsRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "List clubs owned by the authenticated user",
  description:
    "Returns all clubs created/owned by the authenticated user across active and inactive statuses.",
  response: {
    200: ownedClubsResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const listMyClubMembershipsRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "List active clubs the authenticated user is a member of",
  description:
    "Returns active clubs where the caller holds an active OWNER, ADMIN, or MEMBER role.",
  response: {
    200: myClubMembershipsResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const searchClubsRouteSchema = {
  tags: ["clubs"],
  headers: localeHeaderSchema,
  summary: "Search active clubs",
  description:
    "Publicly discovers active table tennis clubs by name or location, giving SUPER tier clubs extra visibility.",
  querystring: searchClubsQuerySchema,
  response: {
    200: searchClubsResponseSchema,
    400: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getClubByIdRouteSchema = {
  tags: ["clubs"],
  headers: clubAuthenticatedHeadersSchema,
  summary: "Get club details and members",
  description:
    "Returns club details and members. Inactive/archived clubs are visible only to the club owner or platform admin.",
  params: clubIdParamsSchema,
  response: {
    200: clubDetailResponseSchema,
    400: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const createClubRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "Create a new club",
  description:
    "Consumes wallet credits according to the selected tier and creates a new club owned by the authenticated user.",
  body: createClubRequestSchema,
  response: {
    201: clubDetailResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const joinClubRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "Request to join a club",
  description:
    "Creates or re-opens a REQUESTED membership for the authenticated user if the club has available slots.",
  params: clubIdParamsSchema,
  response: {
    200: clubMemberViewSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const updateClubMemberRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "Manage club member requests, roles, and removals",
  description:
    "Allows club OWNER or ADMIN to accept/reject requests, OWNER to promote/demote ADMINs, and OWNER/ADMIN to remove eligible members.",
  params: clubMemberParamsSchema,
  body: updateClubMemberBodySchema,
  response: {
    200: clubMemberViewSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const changeClubPlanBodySchema = z
  .object({
    targetTier: ClubTierEnum,
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const updateClubRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "Update club details or status",
  description:
    "Allows the club owner or a platform admin to update club fields or deactivate/reactivate.",
  params: clubIdParamsSchema,
  body: updateClubBodySchema,
  response: {
    200: clubDetailResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const changeClubPlanRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "Upgrade, downgrade, or cancel a scheduled club plan change",
  description:
    "Owner-only endpoint for managing club subscription tier. Upgrades charge immediately (difference for STANDARD -> SUPER) and reset the 30-day cycle. Downgrades are scheduled via pendingTier until nextBillingAt.",
  params: clubIdParamsSchema,
  body: changeClubPlanBodySchema,
  response: {
    200: clubDetailResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const deactivateClubRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "Deactivate a club and remove non-owner members",
  description:
    "Sets club to INACTIVE, clears recurring billing, and removes all non-owner members.",
  params: clubIdParamsSchema,
  response: {
    200: clubDetailResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const archiveClubRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "Archive a club",
  description:
    "Archives an existing club, clears billing, and removes non-owner members when requested by its owner or a platform admin.",
  params: clubIdParamsSchema,
  response: {
    200: clubDetailResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getProfileClubsRouteSchema = {
  tags: ["clubs"],
  headers: clubAuthenticatedHeadersSchema,
  summary: "Get active public clubs for a player profile",
  params: profileClubsParamsSchema,
  response: {
    200: profileClubsResponseSchema,
    400: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const updateMyClubVisibilityRouteSchema = {
  ...protectedClubsRouteBaseSchema,
  summary: "Show or hide a club membership on the authenticated user's profile",
  params: updateMyClubVisibilityParamsSchema,
  body: updateMyClubVisibilityBodySchema,
  response: {
    200: clubMemberViewSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};
