import { randomUUID } from "node:crypto";
import { optimizeImageBuffer } from "./uploads.image-processor.js";
import {
  MAX_UPLOAD_FILE_BYTES,
  UPLOAD_PURPOSE_MAX_DIMENSION,
  UploadTooLargeError,
  type ObjectStorageProvider,
  type UploadImageResponse,
  type UploadPurpose
} from "./uploads.types.js";

export type UploadImageInput = {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  purpose: UploadPurpose;
  uploadedByUserId: string;
};

export class UploadsService {
  public constructor(private readonly storageProvider: ObjectStorageProvider) {}

  public async uploadImage(
    input: UploadImageInput
  ): Promise<UploadImageResponse> {
    if (input.buffer.length > MAX_UPLOAD_FILE_BYTES) {
      throw new UploadTooLargeError({
        maxBytes: MAX_UPLOAD_FILE_BYTES,
        actualBytes: input.buffer.length
      });
    }

    const maxDimension = UPLOAD_PURPOSE_MAX_DIMENSION[input.purpose];

    // Always validate and re-encode image bytes server-side via sharp, stripping EXIF/GPS
    const optimized = await optimizeImageBuffer(input.buffer, {
      maxWidth: maxDimension,
      maxHeight: maxDimension
    });

    const sanitizedFilename = `${input.purpose}-${Date.now()}-${randomUUID().slice(0, 8)}.webp`;

    const stored = await this.storageProvider.uploadFile({
      buffer: optimized.buffer,
      filename: sanitizedFilename,
      contentType: optimized.contentType
    });

    return {
      url: stored.url,
      contentType: optimized.contentType,
      width: optimized.width,
      height: optimized.height,
      sizeBytes: optimized.sizeBytes
    };
  }
}
