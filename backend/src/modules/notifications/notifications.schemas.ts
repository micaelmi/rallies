import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import {
  NOTIFICATION_ACTION_STATUSES,
  NOTIFICATION_TYPES
} from "./notifications.types.js";

export const notificationsAuthenticatedHeadersSchema = localeHeaderSchema.extend({
  authorization: z.string().min(1).optional()
});

export const ListNotificationsQuerySchema = z
  .object({
    unreadOnly: z.enum(["true", "false"]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const NotificationIdParamsSchema = z
  .object({
    id: z.string().trim().min(1).max(191)
  })
  .strict();

export const NotificationActorSchema = z.object({
  id: z.string(),
  fullName: z.string().nullable(),
  username: z.string().nullable(),
  avatarUrl: z.string().nullable()
});

export const NotificationViewSchema = z.object({
  id: z.string(),
  userId: z.string(),
  actorUserId: z.string().nullable(),
  actor: NotificationActorSchema.nullable(),
  type: z.enum(NOTIFICATION_TYPES),
  actionStatus: z.enum(NOTIFICATION_ACTION_STATUSES),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  payload: z.record(z.string(), z.unknown()),
  readAt: z.date().nullable(),
  actedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const ListNotificationsResponseSchema = z.object({
  items: z.array(NotificationViewSchema),
  unreadCount: z.number().int().min(0),
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().min(0)
});

export const UnreadCountResponseSchema = z.object({
  unreadCount: z.number().int().min(0)
});

export const MarkAllReadResponseSchema = z.object({
  updatedCount: z.number().int().min(0)
});

export const DeleteNotificationResponseSchema = z.object({
  deleted: z.literal(true)
});

const protectedNotificationsRouteBaseSchema = {
  tags: ["notifications"],
  headers: notificationsAuthenticatedHeadersSchema,
  security: [{ bearerAuth: [] }]
};

export const listNotificationsRouteSchema = {
  ...protectedNotificationsRouteBaseSchema,
  summary: "List authenticated user notifications",
  description:
    "Returns paginated in-app notifications ordered newest-first, along with the current unread count.",
  querystring: ListNotificationsQuerySchema,
  response: {
    200: ListNotificationsResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getUnreadCountRouteSchema = {
  ...protectedNotificationsRouteBaseSchema,
  summary: "Get unread notification count",
  description:
    "Returns the number of unread notifications for the authenticated user.",
  response: {
    200: UnreadCountResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const markNotificationReadRouteSchema = {
  ...protectedNotificationsRouteBaseSchema,
  summary: "Mark a single notification as read",
  description:
    "Marks an owned notification as read and returns the updated notification view.",
  params: NotificationIdParamsSchema,
  response: {
    200: NotificationViewSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const markAllNotificationsReadRouteSchema = {
  ...protectedNotificationsRouteBaseSchema,
  summary: "Mark all notifications as read",
  description:
    "Marks all unread notifications owned by the authenticated user as read.",
  response: {
    200: MarkAllReadResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const deleteNotificationRouteSchema = {
  ...protectedNotificationsRouteBaseSchema,
  summary: "Dismiss/delete a notification",
  description:
    "Deletes a single notification owned by the authenticated user.",
  params: NotificationIdParamsSchema,
  response: {
    200: DeleteNotificationResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};
