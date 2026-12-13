import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { clubAuthenticatedHeadersSchema } from "./clubs.schemas.js";
import {
  ANNOUNCEMENT_FILTER_STATUSES,
  ANNOUNCEMENT_STATUSES,
  ANNOUNCEMENT_VISIBILITIES
} from "./clubs.announcements.types.js";

export const AnnouncementStatusEnum = z.enum(ANNOUNCEMENT_STATUSES);
export const AnnouncementVisibilityEnum = z.enum(ANNOUNCEMENT_VISIBILITIES);
export const AnnouncementFilterStatusEnum = z.enum(ANNOUNCEMENT_FILTER_STATUSES);

const protectedAnnouncementHeadersSchema = clubAuthenticatedHeadersSchema.extend({
  authorization: z.string().min(1).optional()
});

const protectedAnnouncementBaseSchema = {
  tags: ["clubs"],
  security: [{ bearerAuth: [] }],
  headers: protectedAnnouncementHeadersSchema
};

export const clubAnnouncementClubParamsSchema = z.object({
  id: z.string().trim().min(1).max(191)
});

export const clubAnnouncementItemParamsSchema = z.object({
  id: z.string().trim().min(1).max(191),
  announcementId: z.string().trim().min(1).max(191)
});

export const listClubAnnouncementsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    status: AnnouncementFilterStatusEnum.default("PUBLISHED")
  })
  .strict();

export const listClubAnnouncementsFeedQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(20).default(5)
  })
  .strict();

export const createClubAnnouncementBodySchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    content: z.string().trim().min(1).max(5000),
    visibility: AnnouncementVisibilityEnum.default("MEMBERS_ONLY"),
    imageUrl: z.url({ protocol: /^https?$/ }).max(500).nullable().optional(),
    isPinned: z.boolean().default(false),
    notifyMembers: z.boolean().default(true)
  })
  .strict();

export const updateClubAnnouncementBodySchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    content: z.string().trim().min(1).max(5000).optional(),
    visibility: AnnouncementVisibilityEnum.optional(),
    imageUrl: z.url({ protocol: /^https?$/ }).max(500).nullable().optional(),
    isPinned: z.boolean().optional(),
    status: AnnouncementStatusEnum.optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for announcement update."
  });

export const announcementAuthorSchema = z.object({
  id: z.string(),
  fullName: z.string().nullable(),
  username: z.string().nullable(),
  avatarUrl: z.string().nullable()
});

export const clubAnnouncementViewSchema = z.object({
  id: z.string(),
  clubId: z.string(),
  createdById: z.string(),
  title: z.string(),
  content: z.string(),
  imageUrl: z.string().nullable(),
  visibility: AnnouncementVisibilityEnum,
  isPinned: z.boolean(),
  status: AnnouncementStatusEnum,
  createdAt: z.date(),
  updatedAt: z.date(),
  author: announcementAuthorSchema
});

export const clubAnnouncementFeedItemSchema = clubAnnouncementViewSchema.extend({
  clubSlug: z.string(),
  clubName: z.string(),
  clubLogoUrl: z.string().nullable()
});

export const listClubAnnouncementsResponseSchema = z.object({
  items: z.array(clubAnnouncementViewSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  canManage: z.boolean(),
  isActiveMember: z.boolean()
});

export const listClubAnnouncementsFeedResponseSchema = z.object({
  items: z.array(clubAnnouncementFeedItemSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative()
});

export const deleteClubAnnouncementResponseSchema = z.object({
  deleted: z.literal(true),
  announcementId: z.string()
});

export const listClubAnnouncementsFeedRouteSchema = {
  ...protectedAnnouncementBaseSchema,
  summary: "List recent published announcements from the caller's active clubs",
  querystring: listClubAnnouncementsFeedQuerySchema,
  response: {
    200: listClubAnnouncementsFeedResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const listClubAnnouncementsRouteSchema = {
  tags: ["clubs"],
  headers: clubAuthenticatedHeadersSchema,
  summary: "List club announcements filtered by caller membership and visibility",
  params: clubAnnouncementClubParamsSchema,
  querystring: listClubAnnouncementsQuerySchema,
  response: {
    200: listClubAnnouncementsResponseSchema,
    400: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const createClubAnnouncementRouteSchema = {
  ...protectedAnnouncementBaseSchema,
  summary: "Create a club announcement and optionally notify active members",
  params: clubAnnouncementClubParamsSchema,
  body: createClubAnnouncementBodySchema,
  response: {
    201: clubAnnouncementViewSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    429: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const updateClubAnnouncementRouteSchema = {
  ...protectedAnnouncementBaseSchema,
  summary: "Update, pin/unpin, or archive/unarchive a club announcement",
  params: clubAnnouncementItemParamsSchema,
  body: updateClubAnnouncementBodySchema,
  response: {
    200: clubAnnouncementViewSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const deleteClubAnnouncementRouteSchema = {
  ...protectedAnnouncementBaseSchema,
  summary: "Permanently delete a club announcement",
  params: clubAnnouncementItemParamsSchema,
  response: {
    200: deleteClubAnnouncementResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};
