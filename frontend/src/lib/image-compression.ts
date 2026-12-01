"use client";

import imageCompression from "browser-image-compression";

const DEFAULT_SKIP_BELOW_BYTES = 300 * 1024;

let cachedWebpSupport: boolean | null = null;

const supportsWebpEncoding = (): boolean => {
  if (cachedWebpSupport !== null) {
    return cachedWebpSupport;
  }

  if (typeof document === "undefined") {
    cachedWebpSupport = false;
    return false;
  }

  try {
    const canvas = document.createElement("canvas");
    cachedWebpSupport = canvas
      .toDataURL("image/webp")
      .startsWith("data:image/webp");
  } catch {
    cachedWebpSupport = false;
  }

  return cachedWebpSupport;
};

const replaceExtension = (filename: string, targetMimeType: string): string => {
  if (targetMimeType !== "image/webp") {
    return filename;
  }
  const clean = filename.trim() || "image";
  const base = clean.replace(/\.[^/.]+$/, "") || "image";
  return `${base}.webp`;
};

export type CompressImageOptions = {
  maxWidthOrHeight?: number;
  maxSizeMB?: number;
  skipBelowBytes?: number;
};

/**
 * Compresses raster images in a Web Worker before multipart upload to reduce bandwidth.
 * Falls back safely to the main thread or original file if CSP blocks worker loading.
 */
export async function compressImageForUpload(
  file: File,
  options?: CompressImageOptions
): Promise<File> {
  const skipBelowBytes = options?.skipBelowBytes ?? DEFAULT_SKIP_BELOW_BYTES;

  if (!file.type.startsWith("image/") || file.size < skipBelowBytes) {
    return file;
  }

  const targetMimeType = supportsWebpEncoding()
    ? "image/webp"
    : file.type || "image/jpeg";

  const baseConfig = {
    maxSizeMB: options?.maxSizeMB ?? 1,
    maxWidthOrHeight: options?.maxWidthOrHeight ?? 1920,
    fileType: targetMimeType
  };

  let compressedBlob: File | Blob;
  try {
    compressedBlob = await imageCompression(file, {
      ...baseConfig,
      useWebWorker: true
    });
  } catch {
    try {
      compressedBlob = await imageCompression(file, {
        ...baseConfig,
        useWebWorker: false
      });
    } catch {
      return file;
    }
  }

  const finalType = compressedBlob.type || targetMimeType;
  const finalName = replaceExtension(file.name, finalType);

  return compressedBlob instanceof File && compressedBlob.name === finalName
    ? compressedBlob
    : new File([compressedBlob], finalName, {
        type: finalType,
        lastModified: file.lastModified
      });
}
