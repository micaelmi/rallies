import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import {
  sanitizePlainText,
  supportAuthenticatedHeadersSchema,
  SupportTicketResponseSchema,
  SupportTicketStatusEnum,
  SupportTicketTypeEnum
} from "../support/support.schemas.js";
import {
  MODERATION_ACTIONS,
  MODERATION_ENTITY_TYPES
} from "./admin.types.js";

export const ModerationEntityTypeEnum = z.enum(MODERATION_ENTITY_TYPES);
export const ModerationActionEnum = z.enum(MODERATION_ACTIONS);

export const adminTicketIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(191)
});

export const UpdateTicketStatusSchema = z
  .object({
    status: SupportTicketStatusEnum,
    adminNote: z
      .string()
      .transform(sanitizePlainText)
      .pipe(z.string().max(2000))
      .optional()
  })
  .strict();

export const ModerateEntitySchema = z
  .object({
    entityType: ModerationEntityTypeEnum,
    entityId: z.string().trim().min(1).max(191),
    action: ModerationActionEnum,
    reason: z
      .string()
      .transform(sanitizePlainText)
      .pipe(z.string().min(3).max(500))
  })
  .strict();

export const AdminTicketsQuerySchema = z
  .object({
    status: SupportTicketStatusEnum.optional(),
    type: SupportTicketTypeEnum.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const AdminModerationSearchQuerySchema = z
  .object({
    entityType: z.enum(["CLUB", "EVENT"]).default("CLUB"),
    query: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const AdminLedgerAuditQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    userId: z.string().trim().min(1).max(191).optional()
  })
  .strict();

export const AdminSupportTicketResponseSchema =
  SupportTicketResponseSchema.extend({
    creatorEmail: z.string().nullable(),
    creatorUsername: z.string().nullable()
  });

export const PaginatedAdminTicketsResponseSchema = z.object({
  items: z.array(AdminSupportTicketResponseSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative()
});

export const ModerationOutcomeResponseSchema = z.object({
  entityType: ModerationEntityTypeEnum,
  entityId: z.string(),
  action: ModerationActionEnum,
  newStatus: z.string(),
  auditLogId: z.string()
});

export const ModeratableEntityResponseSchema = z.object({
  entityType: z.enum(["CLUB", "EVENT"]),
  id: z.string(),
  title: z.string(),
  status: z.string(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  updatedAt: z.date()
});

export const PaginatedModeratableEntitiesResponseSchema = z.object({
  items: z.array(ModeratableEntityResponseSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative()
});

export const LedgerAuditItemSchema = z.object({
  id: z.string(),
  walletId: z.string(),
  userId: z.string(),
  userEmail: z.string().nullable(),
  type: z.enum(["CREDIT", "DEBIT"]),
  amount: z.number().int(),
  referenceType: z.string().nullable(),
  referenceId: z.string().nullable(),
  description: z.string().nullable(),
  createdAt: z.date()
});

export const AdminAuditLogItemSchema = z.object({
  id: z.string(),
  actorUserId: z.string(),
  actorEmail: z.string().nullable(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  reason: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.date()
});

export const AdminLedgerAuditResponseSchema = z.object({
  ledgerEntries: z.array(LedgerAuditItemSchema),
  auditLogs: z.array(AdminAuditLogItemSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  totalLedgerEntries: z.number().int().nonnegative(),
  totalAuditLogs: z.number().int().nonnegative()
});

const protectedAdminRouteBaseSchema = {
  tags: ["Admin"],
  headers: supportAuthenticatedHeadersSchema,
  security: [{ bearerAuth: [] }]
};

export const adminListTicketsRouteSchema = {
  ...protectedAdminRouteBaseSchema,
  summary: "List all support tickets for platform admin triage",
  querystring: AdminTicketsQuerySchema,
  response: {
    200: PaginatedAdminTicketsResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const adminUpdateTicketRouteSchema = {
  ...protectedAdminRouteBaseSchema,
  summary: "Update support ticket status and admin response note",
  params: adminTicketIdParamsSchema,
  body: UpdateTicketStatusSchema,
  response: {
    200: AdminSupportTicketResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const adminModerateEntityRouteSchema = {
  ...protectedAdminRouteBaseSchema,
  summary: "Archive or restore a club, event, or profile with audit trail",
  body: ModerateEntitySchema,
  response: {
    200: ModerationOutcomeResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const adminSearchModerationEntitiesRouteSchema = {
  ...protectedAdminRouteBaseSchema,
  summary: "Search clubs or events for admin moderation",
  querystring: AdminModerationSearchQuerySchema,
  response: {
    200: PaginatedModeratableEntitiesResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const adminLedgerAuditRouteSchema = {
  ...protectedAdminRouteBaseSchema,
  summary: "Inspect wallet ledger entries and admin audit logs",
  querystring: AdminLedgerAuditQuerySchema,
  response: {
    200: AdminLedgerAuditResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    500: errorResponseSchema
  }
};
