import type { FastifyInstance } from "fastify";
import { SENSITIVE_RATE_LIMIT } from "../../plugins/rate-limit.js";
import { UploadsController } from "./uploads.controller.js";
import { uploadImageRouteSchema } from "./uploads.schemas.js";
import { UploadsService } from "./uploads.service.js";
import { UploadThingStorageProvider } from "./uploads.storage.js";
import type { ObjectStorageProvider, UploadImageQuery } from "./uploads.types.js";

export type UploadsRoutesOptions = {
  storageProvider?: ObjectStorageProvider;
};

export const registerUploadsRoutes = async (
  app: FastifyInstance,
  opts: UploadsRoutesOptions = {}
): Promise<void> => {
  const storageProvider =
    opts.storageProvider ??
    new UploadThingStorageProvider(app.config?.UPLOADTHING_TOKEN);
  const uploadsService = new UploadsService(storageProvider);
  const uploadsController = new UploadsController(uploadsService);

  app.post<{ Querystring: UploadImageQuery }>(
    "/images",
    {
      preHandler: app.requireAuth,
      schema: uploadImageRouteSchema,
      config: {
        rateLimit: SENSITIVE_RATE_LIMIT
      }
    },
    uploadsController.uploadImage
  );
};
