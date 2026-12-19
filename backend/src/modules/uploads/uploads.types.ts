import type { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";
import type { uploadImageQuerySchema, uploadImageResponseSchema } from "./uploads.schemas.js";

export const UPLOAD_PURPOSES = [
  "club_logo",
  "club_cover",
  "club_announcement",
  "event_banner",
  "league_logo",
  "tournament_image"
] as const;
export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];

export const UPLOAD_PURPOSE_MAX_DIMENSION: Record<UploadPurpose, number> = {
  club_logo: 512,
  club_cover: 1600,
  club_announcement: 1600,
  event_banner: 1600,
  league_logo: 512,
  tournament_image: 1024
};

export const MAX_UPLOAD_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_INPUT_PIXELS = 40_000_000;

export type UploadImageQuery = z.infer<typeof uploadImageQuerySchema>;
export type UploadImageResponse = z.infer<typeof uploadImageResponseSchema>;

export type OptimizedImageOutput = {
  buffer: Buffer;
  contentType: "image/webp";
  width: number;
  height: number;
  sizeBytes: number;
};

export type OptimizedFileResult =
  | (OptimizedImageOutput & {
      filename: string;
      wasOptimized: true;
    })
  | {
      buffer: Buffer;
      filename: string;
      contentType: string;
      sizeBytes: number;
      wasOptimized: false;
    };

export type ObjectStorageUploadInput = {
  buffer: Buffer;
  filename: string;
  contentType: string;
};

export type ObjectStorageUploadResult = {
  url: string;
};

export interface ObjectStorageProvider {
  uploadFile(input: ObjectStorageUploadInput): Promise<ObjectStorageUploadResult>;
}

export class InvalidImageUploadError extends AppError {
  public constructor(details?: Record<string, unknown>) {
    super({
      code: "INVALID_IMAGE_UPLOAD",
      messageKey: "errors.uploads.invalid_image",
      statusCode: 400,
      ...(details ? { details } : {})
    });
    this.name = "InvalidImageUploadError";
  }
}

export class UploadTooLargeError extends AppError {
  public constructor(details?: Record<string, unknown>) {
    super({
      code: "UPLOAD_FILE_TOO_LARGE",
      messageKey: "errors.uploads.file_too_large",
      statusCode: 413,
      ...(details ? { details } : {})
    });
    this.name = "UploadTooLargeError";
  }
}

export class UploadStorageUnavailableError extends AppError {
  public constructor(details?: Record<string, unknown>) {
    super({
      code: "UPLOAD_STORAGE_UNAVAILABLE",
      messageKey: "errors.uploads.storage_unavailable",
      statusCode: 503,
      ...(details ? { details } : {})
    });
    this.name = "UploadStorageUnavailableError";
  }
}
