import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { clubAuthenticatedHeadersSchema } from "./clubs.schemas.js";

const id = z.string().trim().min(1).max(191);
const cursorPosition = z.strictObject({ createdAt: z.iso.datetime(), id });

export function decodeCursor(value: string) {
  try {
    const result = cursorPosition.safeParse(
      JSON.parse(Buffer.from(value, "base64url").toString())
    );
    if (result.success)
      return { createdAt: new Date(result.data.createdAt), id: result.data.id };
  } catch {
    return undefined;
  }
}

export const listMessagesQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(50).default(30),
  cursor: z
    .string()
    .max(512)
    .regex(/^[\w-]+$/)
    .refine((value) => !!decodeCursor(value))
    .optional()
});

export const createMessageBody = z.strictObject({
  body: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .refine((body) => !body.includes("\0")),
  clientMessageId: z.uuid()
});

const message = z.strictObject({
  id,
  body: z.string(),
  createdAt: z.date(),
  author: z.strictObject({
    id,
    name: z.string().nullable(),
    avatarUrl: z.string().nullable()
  }),
  clientMessageId: z.uuid().nullable(),
  canDelete: z.boolean()
});

const base = {
  tags: ["clubs"],
  security: [{ bearerAuth: [] }],
  headers: clubAuthenticatedHeadersSchema,
  params: z.strictObject({ clubId: id })
};
const errors = {
  400: errorResponseSchema,
  401: errorResponseSchema,
  403: errorResponseSchema,
  404: errorResponseSchema,
  429: errorResponseSchema,
  500: errorResponseSchema
};

export const listMessagesSchema = {
  ...base,
  summary:
    "List club messages newest first for active members or platform admins",
  querystring: listMessagesQuery,
  response: {
    ...errors,
    200: z.strictObject({
      items: z.array(message),
      nextCursor: z.string().nullable(),
      canSend: z.boolean()
    })
  }
};

export const createMessageSchema = {
  ...base,
  summary:
    "Send plain text as an active member (10 messages per 15 seconds per club and user)",
  body: createMessageBody,
  response: {
    ...errors,
    201: message,
    409: errorResponseSchema,
    503: errorResponseSchema
  }
};

export const deleteMessageSchema = {
  ...base,
  summary: "Soft-delete as an active author, club owner or club admin",
  params: base.params.extend({ messageId: id }),
  response: { ...errors, 204: z.undefined() }
};
