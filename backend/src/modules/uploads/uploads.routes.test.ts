import multipart from "@fastify/multipart";
import type { PrismaClient } from "@prisma/client";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider
} from "fastify-type-provider-zod";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppEnv } from "../../config/env.js";
import { authPlugin } from "../../plugins/auth.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { localeContextPlugin } from "../../plugins/locale-context.js";
import { registerUploadsRoutes } from "./uploads.routes.js";
import type { ObjectStorageProvider } from "./uploads.types.js";

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const createMockPrisma = () => {
  const user = {
    id: "user_1",
    clerkUserId: "clerk_1",
    email: "hugo@example.com",
    role: "USER" as const,
    firstName: "Hugo",
    lastName: "Calderano",
    fullName: "Hugo Calderano",
    avatarUrl: null,
    profile: { id: "profile_1" }
  };

  return {
    user: {
      findUnique: async () => user
    }
  } as unknown as PrismaClient;
};

const buildMultipartBody = (params: {
  boundary: string;
  filename: string;
  contentType: string;
  content: Buffer;
}): Buffer => {
  const header = Buffer.from(
    `--${params.boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${params.filename}"\r\n` +
      `Content-Type: ${params.contentType}\r\n\r\n`
  );
  const footer = Buffer.from(`\r\n--${params.boundary}--\r\n`);
  return Buffer.concat([header, params.content, footer]);
};

describe("POST /api/v1/uploads/images", () => {
  let appToClose: ReturnType<typeof Fastify> | null = null;

  afterEach(async () => {
    if (appToClose) {
      await appToClose.close();
      appToClose = null;
    }
  });

  const buildTestApp = async (storageProvider: ObjectStorageProvider) => {
    const app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.decorate("config", testEnv);
    app.decorate("prisma", createMockPrisma());

    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(multipart, {
      limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 5 }
    });
    await app.register(authPlugin, {
      verifyAuthToken: async (token) => {
        if (token === "token-user-1") return { sub: "clerk_1" };
        throw new Error("invalid");
      },
      fetchClerkUserEmail: async () => "hugo@example.com"
    });
    await app.register(
      async (scoped) => registerUploadsRoutes(scoped, { storageProvider }),
      { prefix: "/api/v1/uploads" }
    );
    await app.ready();
    appToClose = app as unknown as ReturnType<typeof Fastify>;
    return app;
  };

  it("rejects unauthenticated requests with 401", async () => {
    const storageProvider: ObjectStorageProvider = {
      uploadFile: vi.fn()
    };
    const app = await buildTestApp(storageProvider);

    const png = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 0, g: 0, b: 0 }
      }
    })
      .png()
      .toBuffer();

    const boundary = "----ralliesBoundary401";
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/uploads/images?purpose=club_logo",
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`
      },
      payload: buildMultipartBody({
        boundary,
        filename: "logo.png",
        contentType: "image/png",
        content: png
      })
    });

    expect(res.statusCode).toBe(401);
    expect(storageProvider.uploadFile).not.toHaveBeenCalled();
  });

  it("returns 400 INVALID_IMAGE_UPLOAD when corrupted bytes claim to be an image", async () => {
    const storageProvider: ObjectStorageProvider = {
      uploadFile: vi.fn()
    };
    const app = await buildTestApp(storageProvider);

    const boundary = "----ralliesBoundary400";
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/uploads/images?purpose=club_cover",
      headers: {
        authorization: "Bearer token-user-1",
        "content-type": `multipart/form-data; boundary=${boundary}`
      },
      payload: buildMultipartBody({
        boundary,
        filename: "fake.png",
        contentType: "image/png",
        content: Buffer.from("corrupted garbage bytes")
      })
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("INVALID_IMAGE_UPLOAD");
    expect(storageProvider.uploadFile).not.toHaveBeenCalled();
  });

  it("resizes and encodes valid PNG to WebP (.webp, image/webp) before calling storage provider", async () => {
    const uploadFile = vi.fn().mockResolvedValue({
      url: "https://utfs.io/f/optimized-logo.webp"
    });
    const app = await buildTestApp({ uploadFile });

    const largeLogo = await sharp({
      create: {
        width: 1200,
        height: 800,
        channels: 3,
        background: { r: 30, g: 64, b: 175 }
      }
    })
      .png()
      .toBuffer();

    const boundary = "----ralliesBoundary200";
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/uploads/images?purpose=club_logo",
      headers: {
        authorization: "Bearer token-user-1",
        "content-type": `multipart/form-data; boundary=${boundary}`
      },
      payload: buildMultipartBody({
        boundary,
        filename: "club-logo.png",
        contentType: "image/png",
        content: largeLogo
      })
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.url).toBe("https://utfs.io/f/optimized-logo.webp");
    expect(body.contentType).toBe("image/webp");
    expect(body.width).toBe(512);
    expect(body.height).toBe(341);
    expect(uploadFile).toHaveBeenCalledTimes(1);
    const storedArg = uploadFile.mock.calls[0]?.[0];
    expect(storedArg.filename.endsWith(".webp")).toBe(true);
    expect(storedArg.contentType).toBe("image/webp");
  });
});
