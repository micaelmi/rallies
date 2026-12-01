import sharp from "sharp";
import {
  InvalidImageUploadError,
  MAX_INPUT_PIXELS,
  type OptimizedFileResult,
  type OptimizedImageOutput
} from "./uploads.types.js";

const SUPPORTED_RASTER_FORMATS = new Set([
  "jpeg",
  "png",
  "webp",
  "avif",
  "gif",
  "tiff",
  "heif"
]);

export const isImageMimeType = (mimeType: string): boolean =>
  mimeType.trim().toLowerCase().startsWith("image/");

const replaceExtensionWithWebp = (filename: string): string => {
  const clean = filename.trim() || "image";
  const withoutExt = clean.replace(/\.[^/.]+$/, "");
  return `${withoutExt || "image"}.webp`;
};

export const optimizeImageBuffer = async (
  buffer: Buffer,
  options?: {
    maxWidth?: number | undefined;
    maxHeight?: number | undefined;
  }
): Promise<OptimizedImageOutput> => {
  if (!buffer || buffer.length === 0) {
    throw new InvalidImageUploadError({ reason: "empty_buffer" });
  }

  const maxWidth = options?.maxWidth ?? 1600;
  const maxHeight = options?.maxHeight ?? 1600;

  let format: string | undefined;
  try {
    const metadata = await sharp(buffer, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: "error"
    }).metadata();
    format = metadata.format;
  } catch (error) {
    throw new InvalidImageUploadError({
      reason: "invalid_image_metadata",
      message: error instanceof Error ? error.message : "Unsupported image"
    });
  }

  if (!format || !SUPPORTED_RASTER_FORMATS.has(format)) {
    throw new InvalidImageUploadError({
      reason: "unsupported_image_format",
      format: format ?? "unknown"
    });
  }

  try {
    // .rotate() auto-orients pixels from EXIF before re-encoding; omitting .withMetadata() strips EXIF/GPS
    const { data, info } = await sharp(buffer, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: "error"
    })
      .rotate()
      .resize({
        width: maxWidth,
        height: maxHeight,
        fit: "inside",
        withoutEnlargement: true
      })
      .webp({ quality: 80, effort: 4 })
      .toBuffer({ resolveWithObject: true });

    if (!info.width || !info.height || data.length === 0) {
      throw new InvalidImageUploadError({ reason: "empty_output" });
    }

    return {
      buffer: data,
      contentType: "image/webp",
      width: info.width,
      height: info.height,
      sizeBytes: data.length
    };
  } catch (error) {
    if (error instanceof InvalidImageUploadError) {
      throw error;
    }

    throw new InvalidImageUploadError({
      reason: "image_processing_failed",
      message: error instanceof Error ? error.message : "Processing failed"
    });
  }
};

export const processFileForUpload = async (input: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  maxWidth?: number | undefined;
  maxHeight?: number | undefined;
}): Promise<OptimizedFileResult> => {
  if (!isImageMimeType(input.mimeType)) {
    return {
      buffer: input.buffer,
      filename: input.filename,
      contentType: input.mimeType,
      sizeBytes: input.buffer.length,
      wasOptimized: false
    };
  }

  const optimized = await optimizeImageBuffer(input.buffer, {
    maxWidth: input.maxWidth,
    maxHeight: input.maxHeight
  });

  return {
    ...optimized,
    filename: replaceExtensionWithWebp(input.filename),
    wasOptimized: true
  };
};
