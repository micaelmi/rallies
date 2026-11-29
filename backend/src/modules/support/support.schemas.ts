import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import {
  SUPPORT_TICKET_STATUSES,
  SUPPORT_TICKET_TYPES
} from "./support.types.js";

/**
 * Strips script/style blocks and HTML markup tags so plain-text support fields
 * remain free of XSS injection payloads while preserving normal text.
 */
export const sanitizePlainText = (input: string): string =>
  input
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<\/?[^>]+>/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export const SupportTicketTypeEnum = z.enum(SUPPORT_TICKET_TYPES);
export const SupportTicketStatusEnum = z.enum(SUPPORT_TICKET_STATUSES);

export const CreateSupportTicketSchema = z
  .object({
    type: SupportTicketTypeEnum,
    subject: z
      .string()
      .transform(sanitizePlainText)
      .pipe(z.string().min(3).max(160)),
    message: z
      .string()
      .transform(sanitizePlainText)
      .pipe(z.string().min(10).max(4000))
  })
  .strict();

export const SupportTicketListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const supportTicketIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(191)
});

export const SupportTicketResponseSchema = z.object({
  id: z.string(),
  createdById: z.string(),
  type: SupportTicketTypeEnum,
  subject: z.string(),
  message: z.string(),
  status: SupportTicketStatusEnum,
  adminNote: z.string().nullable(),
  answeredById: z.string().nullable(),
  answeredAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const PaginatedSupportTicketsResponseSchema = z.object({
  items: z.array(SupportTicketResponseSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative()
});

export const supportAuthenticatedHeadersSchema = localeHeaderSchema.extend({
  authorization: z.string().min(1).optional()
});

const protectedSupportRouteBaseSchema = {
  tags: ["support"],
  headers: supportAuthenticatedHeadersSchema,
  security: [{ bearerAuth: [] }]
};

export const createSupportTicketRouteSchema = {
  ...protectedSupportRouteBaseSchema,
  summary: "Submit a support request, feedback, or feature suggestion",
  description:
    "Creates a new SupportTicket owned by the authenticated user and sanitizes XSS markup.",
  body: CreateSupportTicketSchema,
  response: {
    201: SupportTicketResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const listMySupportTicketsRouteSchema = {
  ...protectedSupportRouteBaseSchema,
  summary: "List support tickets submitted by the authenticated user",
  querystring: SupportTicketListQuerySchema,
  response: {
    200: PaginatedSupportTicketsResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const cancelSupportTicketRouteSchema = {
  ...protectedSupportRouteBaseSchema,
  summary: "Unsend/cancel a support ticket created by the authenticated user",
  description:
    "Marks the creator's support ticket as CANCELLED so it disappears from their active list while remaining visible in admin audit triage.",
  params: supportTicketIdParamsSchema,
  response: {
    200: SupportTicketResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};
