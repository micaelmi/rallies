import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import { UPLOAD_PURPOSES } from "./uploads.types.js";

export const UploadPurposeEnum = z.enum(UPLOAD_PURPOSES);

export const uploadImageQuerySchema = z
  .object({
    purpose: UploadPurposeEnum.default("club_cover")
  })
  .strict();

export const uploadImageResponseSchema = z.object({
  url: z.url(),
  contentType: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sizeBytes: z.number().int().positive()
});

export const uploadImageRouteSchema = {
  tags: ["uploads"],
  consumes: ["multipart/form-data"],
  security: [{ bearerAuth: [] }],
  summary: "Validate, sanitize, convert to WebP, and upload an image",
  headers: localeHeaderSchema.extend({
    authorization: z.string().min(1).optional()
  }),
  querystring: uploadImageQuerySchema,
  response: {
    200: uploadImageResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    413: errorResponseSchema,
    500: errorResponseSchema,
    503: errorResponseSchema
  }
};
