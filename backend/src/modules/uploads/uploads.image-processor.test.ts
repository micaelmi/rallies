import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  optimizeImageBuffer,
  processFileForUpload
} from "./uploads.image-processor.js";
import { InvalidImageUploadError } from "./uploads.types.js";

describe("uploads image processor", () => {
  it("resizes oversized PNG down to fit inside maxWidth/maxHeight and converts to WebP", async () => {
    const input = await sharp({
      create: {
        width: 2400,
        height: 1200,
        channels: 3,
        background: { r: 29, g: 78, b: 216 }
      }
    })
      .png()
      .toBuffer();

    const result = await optimizeImageBuffer(input, {
      maxWidth: 1600,
      maxHeight: 1600
    });

    expect(result.contentType).toBe("image/webp");
    expect(result.width).toBe(1600);
    expect(result.height).toBe(800);
    expect(result.sizeBytes).toBe(result.buffer.length);

    const outMeta = await sharp(result.buffer).metadata();
    expect(outMeta.format).toBe("webp");
    expect(outMeta.width).toBe(1600);
    expect(outMeta.height).toBe(800);
  });

  it("does not enlarge images smaller than the target cap", async () => {
    const input = await sharp({
      create: {
        width: 200,
        height: 150,
        channels: 4,
        background: { r: 16, g: 185, b: 129, alpha: 1 }
      }
    })
      .png()
      .toBuffer();

    const result = await optimizeImageBuffer(input, {
      maxWidth: 512,
      maxHeight: 512
    });

    expect(result.width).toBe(200);
    expect(result.height).toBe(150);
    expect(result.contentType).toBe("image/webp");
  });

  it("auto-orients pixels from EXIF orientation and strips sensitive EXIF/GPS metadata", async () => {
    const inputWithExif = await sharp({
      create: {
        width: 300,
        height: 150,
        channels: 3,
        background: { r: 220, g: 38, b: 38 }
      }
    })
      .jpeg()
      .withMetadata({
        orientation: 6,
        exif: {
          IFD0: {
            Make: "SecretPhone"
          }
        }
      })
      .toBuffer();

    const inputMeta = await sharp(inputWithExif).metadata();
    expect(inputMeta.exif).toBeDefined();
    expect(inputMeta.orientation).toBe(6);

    const result = await optimizeImageBuffer(inputWithExif, {
      maxWidth: 1600,
      maxHeight: 1600
    });

    // Orientation 6 rotates 300x150 clockwise by 90 degrees -> 150x300
    expect(result.width).toBe(150);
    expect(result.height).toBe(300);

    const outMeta = await sharp(result.buffer).metadata();
    expect(outMeta.format).toBe("webp");
    expect(outMeta.exif).toBeUndefined();
    expect(outMeta.orientation).toBeUndefined();
  });

  it("throws InvalidImageUploadError (400) for corrupted or non-image buffers", async () => {
    await expect(
      optimizeImageBuffer(Buffer.from("not actually an image"))
    ).rejects.toBeInstanceOf(InvalidImageUploadError);

    await expect(optimizeImageBuffer(Buffer.alloc(0))).rejects.toBeInstanceOf(
      InvalidImageUploadError
    );
  });

  it("bypasses non-image files cleanly in processFileForUpload", async () => {
    const pdfBuffer = Buffer.from("%PDF-1.4\n%fake-pdf");
    const result = await processFileForUpload({
      buffer: pdfBuffer,
      filename: "rules.pdf",
      mimeType: "application/pdf"
    });

    expect(result.wasOptimized).toBe(false);
    expect(result.filename).toBe("rules.pdf");
    expect(result.contentType).toBe("application/pdf");
    expect(result.buffer).toEqual(pdfBuffer);
  });
});
