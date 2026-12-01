import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { UploadsService } from "./uploads.service.js";
import {
  InvalidImageUploadError,
  MAX_UPLOAD_FILE_BYTES,
  UploadTooLargeError,
  type UploadImageQuery
} from "./uploads.types.js";

type UploadImageRequest = FastifyRequest<{
  Querystring: UploadImageQuery;
}>;

const isMultipartTooLargeError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === "FST_REQ_FILE_TOO_LARGE";

export class UploadsController {
  public constructor(private readonly uploadsService: UploadsService) {}

  public uploadImage = async (
    request: UploadImageRequest,
    reply: FastifyReply
  ) => {
    const userId = request.authUser?.userId;
    if (!userId) {
      throw new AppError({
        code: "AUTHENTICATION_REQUIRED",
        messageKey: "errors.auth.authentication_required",
        statusCode: 401
      });
    }

    let part: Awaited<ReturnType<typeof request.file>> | undefined;
    try {
      part = await request.file();
    } catch (error) {
      if (isMultipartTooLargeError(error)) {
        throw new UploadTooLargeError({ maxBytes: MAX_UPLOAD_FILE_BYTES });
      }
      throw new InvalidImageUploadError({ reason: "invalid_multipart_payload" });
    }

    if (!part) {
      throw new InvalidImageUploadError({ reason: "missing_file" });
    }

    let buffer: Buffer;
    try {
      buffer = await part.toBuffer();
    } catch (error) {
      if (isMultipartTooLargeError(error)) {
        throw new UploadTooLargeError({ maxBytes: MAX_UPLOAD_FILE_BYTES });
      }
      throw new InvalidImageUploadError({ reason: "file_read_failed" });
    }

    if (part.file.truncated) {
      throw new UploadTooLargeError({ maxBytes: MAX_UPLOAD_FILE_BYTES });
    }

    const result = await this.uploadsService.uploadImage({
      buffer,
      filename: part.filename,
      mimeType: part.mimetype,
      purpose: request.query.purpose,
      uploadedByUserId: userId
    });

    return reply.status(200).send(result);
  };
}
