import { UTApi, UTFile } from "uploadthing/server";
import {
  UploadStorageUnavailableError,
  type ObjectStorageProvider,
  type ObjectStorageUploadInput,
  type ObjectStorageUploadResult
} from "./uploads.types.js";

export class UploadThingStorageProvider implements ObjectStorageProvider {
  private readonly utapi: UTApi | null;

  public constructor(token?: string | undefined) {
    this.utapi = token?.trim() ? new UTApi({ token: token.trim() }) : null;
  }

  public async uploadFile(
    input: ObjectStorageUploadInput
  ): Promise<ObjectStorageUploadResult> {
    if (!this.utapi) {
      throw new UploadStorageUnavailableError({ reason: "missing_token" });
    }

    const utFile = new UTFile(
      [new Uint8Array(input.buffer)],
      input.filename,
      { type: input.contentType }
    );

    const result = await this.utapi.uploadFiles(utFile);

    if (result.error || !result.data?.ufsUrl) {
      throw new UploadStorageUnavailableError({
        reason: "uploadthing_failed",
        message: result.error?.message ?? "Missing uploaded file URL"
      });
    }

    return {
      url: result.data.ufsUrl
    };
  }
}
