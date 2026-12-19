import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import { EVENT_STATUSES } from "./events.types.js";

export const eventAuthenticatedHeadersSchema = localeHeaderSchema.extend({
  authorization: z.string().min(1).optional()
});

export const EventStatusEnum = z.enum(EVENT_STATUSES);

export const phoneHasDigits = (value?: string | null): boolean =>
  Boolean(value && value.replace(/\D/g, "").length >= 7);

export const eventTagSchema = z.object({
  id: z.string(),
  slug: z.string(),
  labelEn: z.string(),
  labelPtBr: z.string(),
  sortOrder: z.number().int()
});

export const createEventDraftSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(1).max(2000),
    clubId: z.string().trim().min(1).max(191).optional(),
    city: z.string().trim().min(1).max(120),
    state: z.string().trim().min(1).max(120).optional(),
    country: z.string().trim().min(1).max(120),
    address: z.string().trim().min(1).max(255),
    imageUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .optional(),
    mapsUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .optional(),
    externalUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .optional(),
    registrationUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .optional(),
    contactName: z.string().trim().min(1).max(120).optional(),
    contactPhone: z.string().trim().min(1).max(40).optional(),
    contactEmail: z.email().max(255).optional(),
    whatsappEnabled: z.boolean().default(false),
    whatsappDefaultMessage: z.string().trim().min(1).max(500).optional(),
    tagSlugs: z.array(z.string().trim().min(1).max(64)).max(10).optional(),
    startDate: z.iso.datetime(),
    endDate: z.iso.datetime()
  })
  .strict()
  .superRefine((value, ctx) => {
    if (Date.parse(value.endDate) < Date.parse(value.startDate)) {
      ctx.addIssue({
        code: "custom",
        message: "endDate must be on or after startDate.",
        path: ["endDate"]
      });
    }
    if (value.whatsappEnabled && !phoneHasDigits(value.contactPhone)) {
      ctx.addIssue({
        code: "custom",
        message: "A valid contactPhone is required when WhatsApp CTA is enabled.",
        path: ["contactPhone"]
      });
    }
  });

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    location: z.string().trim().min(1).max(120).optional(),
    tags: z.string().trim().min(1).max(500).optional(),
    status: EventStatusEnum.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const marketplaceEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    location: z.string().trim().min(1).max(120).optional(),
    tags: z.string().trim().min(1).max(500).optional(),
    limitPerSection: z.coerce.number().int().min(1).max(50).default(24)
  })
  .strict();

export const eventIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(191)
});

export const publishEventBodySchema = z
  .object({
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const boostEventBodySchema = z
  .object({
    durationDays: z.number().int().min(1).max(30).default(7),
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const updateEventBodySchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().min(1).max(2000).optional(),
    clubId: z.string().trim().min(1).max(191).nullable().optional(),
    city: z.string().trim().min(1).max(120).nullable().optional(),
    state: z.string().trim().min(1).max(120).nullable().optional(),
    country: z.string().trim().min(1).max(120).nullable().optional(),
    address: z.string().trim().min(1).max(255).optional(),
    imageUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable()
      .optional(),
    mapsUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable()
      .optional(),
    externalUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable()
      .optional(),
    registrationUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable()
      .optional(),
    contactName: z.string().trim().min(1).max(120).nullable().optional(),
    contactPhone: z.string().trim().min(1).max(40).nullable().optional(),
    contactEmail: z.email().max(255).nullable().optional(),
    whatsappEnabled: z.boolean().optional(),
    whatsappDefaultMessage: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .nullable()
      .optional(),
    tagSlugs: z.array(z.string().trim().min(1).max(64)).max(10).optional(),
    startDate: z.iso.datetime().optional(),
    endDate: z.iso.datetime().optional(),
    status: z.enum(["DRAFT", "CANCELLED", "ARCHIVED"]).optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  })
  .refine(
    (value) =>
      value.startDate === undefined ||
      value.endDate === undefined ||
      Date.parse(value.endDate) >= Date.parse(value.startDate),
    {
      message: "endDate must be on or after startDate.",
      path: ["endDate"]
    }
  );

export const eventRecordSchema = z.object({
  id: z.string(),
  clubId: z.string().nullable(),
  title: z.string(),
  description: z.string(),
  imageUrl: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  country: z.string().nullable(),
  address: z.string(),
  mapsUrl: z.string().nullable(),
  externalUrl: z.string().nullable(),
  contactName: z.string().nullable(),
  contactPhone: z.string().nullable(),
  contactEmail: z.string().nullable(),
  whatsappEnabled: z.boolean(),
  whatsappDefaultMessage: z.string().nullable(),
  startAt: z.date(),
  endAt: z.date(),
  registrationUrl: z.string().nullable(),
  tags: z.array(eventTagSchema),
  createdById: z.string(),
  status: EventStatusEnum,
  publishedAt: z.date().nullable(),
  publishedStartAt: z.date().nullable(),
  publishedEndAt: z.date().nullable(),
  isBoosted: z.boolean(),
  boostedUntil: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date()
});

export const deleteEventResponseSchema = z.object({
  id: z.string(),
  deleted: z.literal(true)
});

export const searchEventsResponseSchema = z.object({
  items: z.array(eventRecordSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative()
});

export const eventsMarketplaceResponseSchema = z.object({
  promoted: z.array(eventRecordSchema),
  upcoming: z.array(eventRecordSchema),
  ongoing: z.array(eventRecordSchema),
  finished: z.array(eventRecordSchema)
});

export const eventTagsResponseSchema = z.object({
  items: z.array(eventTagSchema)
});

export const ownedEventsResponseSchema = z.object({
  items: z.array(eventRecordSchema)
});

const protectedEventsRouteBaseSchema = {
  tags: ["events"],
  headers: eventAuthenticatedHeadersSchema,
  security: [{ bearerAuth: [] }]
};

export const listEventTagsRouteSchema = {
  tags: ["events"],
  headers: localeHeaderSchema,
  summary: "List active event tags",
  description: "Returns all active dynamic event tags available for filtering and tagging events.",
  response: {
    200: eventTagsResponseSchema,
    500: errorResponseSchema
  }
};

export const marketplaceEventsRouteSchema = {
  tags: ["events"],
  headers: eventAuthenticatedHeadersSchema,
  summary: "Get marketplace event carousels",
  description:
    "Returns published events grouped into promoted, upcoming, ongoing, and finished sections with shared name, location, and tag filters.",
  querystring: marketplaceEventsQuerySchema,
  response: {
    200: eventsMarketplaceResponseSchema,
    400: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const listOwnedEventsRouteSchema = {
  ...protectedEventsRouteBaseSchema,
  summary: "List events created by the authenticated user",
  description:
    "Returns all events created by the authenticated user across draft, published, cancelled, and archived statuses.",
  response: {
    200: ownedEventsResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const searchEventsRouteSchema = {
  tags: ["events"],
  headers: localeHeaderSchema,
  summary: "Discover tournaments and events",
  description:
    "Publicly lists published events filtered by name, location, and tags, prioritizing boosted events.",
  querystring: searchEventsQuerySchema,
  response: {
    200: searchEventsResponseSchema,
    400: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getEventByIdRouteSchema = {
  tags: ["events"],
  headers: eventAuthenticatedHeadersSchema,
  summary: "Get event details",
  description: "Returns a published event's details.",
  params: eventIdParamsSchema,
  response: {
    200: eventRecordSchema,
    400: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const createEventDraftRouteSchema = {
  ...protectedEventsRouteBaseSchema,
  summary: "Create a draft event",
  description:
    "Creates an unpublished event draft owned by the authenticated organizer.",
  body: createEventDraftSchema,
  response: {
    201: eventRecordSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const publishEventRouteSchema = {
  ...protectedEventsRouteBaseSchema,
  summary: "Publish a draft event",
  description:
    "Consumes wallet credits idempotently and transitions an organizer's draft event to PUBLISHED.",
  params: eventIdParamsSchema,
  body: publishEventBodySchema,
  response: {
    200: eventRecordSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const boostEventRouteSchema = {
  ...protectedEventsRouteBaseSchema,
  summary: "Boost a published event",
  description:
    "Consumes wallet credits idempotently and boosts a published event to the top of discovery listings.",
  params: eventIdParamsSchema,
  body: boostEventBodySchema,
  response: {
    200: eventRecordSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const updateEventRouteSchema = {
  ...protectedEventsRouteBaseSchema,
  summary: "Update event details",
  description: "Allows the event creator or a platform admin to update event fields.",
  params: eventIdParamsSchema,
  body: updateEventBodySchema,
  response: {
    200: eventRecordSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const archiveEventRouteSchema = {
  ...protectedEventsRouteBaseSchema,
  summary: "Archive a published event",
  description:
    "Archives a published event when requested by its creator or a platform admin, clearing any active boost.",
  params: eventIdParamsSchema,
  response: {
    200: eventRecordSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const deleteEventRouteSchema = {
  ...protectedEventsRouteBaseSchema,
  summary: "Delete a draft event",
  description:
    "Permanently deletes a draft event when requested by its creator or a platform admin.",
  params: eventIdParamsSchema,
  response: {
    200: deleteEventResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};
