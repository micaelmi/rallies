import type { PrismaClient } from "@prisma/client";
import websocket from "@fastify/websocket";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider
} from "fastify-type-provider-zod";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppEnv } from "../config/env.js";
import { authPlugin } from "./auth.js";
import { errorHandlerPlugin } from "./error-handler.js";
import { localeContextPlugin } from "./locale-context.js";
import { registerRoutes } from "./routes.js";
import { swaggerPlugin } from "./swagger.js";

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  SWAGGER_BASE_URL: "http://localhost:3344"
};

describe("OpenAPI & Swagger contract verification", () => {
  let app: ReturnType<typeof Fastify>;

  beforeEach(async () => {
    app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);

    app.decorate("config", testEnv);
    app.decorate("prisma", {} as PrismaClient);

    await app.register(websocket);
    await app.register(swaggerPlugin);
    await app.register(authPlugin);
    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(registerRoutes);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("generates a valid OpenAPI 3 document with all /api/v1/profiles/* routes and declared tags", async () => {
    const spec = app.swagger() as {
      openapi?: string;
      info?: { title?: string; version?: string };
      tags?: Array<{ name: string }>;
      paths?: Record<string, Record<string, Record<string, unknown>>>;
    };

    expect(spec.openapi).toMatch(/^3\./);
    expect(spec.info?.title).toBe("Rallies Backend API");
    expect(
      (
        spec as {
          components?: { securitySchemes?: Record<string, unknown> };
        }
      ).components?.securitySchemes
    ).toHaveProperty("bearerAuth");

    const declaredTags = new Set((spec.tags ?? []).map((tag) => tag.name));
    expect(declaredTags.has("profiles")).toBe(true);
    expect(declaredTags.has("clubs")).toBe(true);
    expect(declaredTags.has("events")).toBe(true);
    expect(declaredTags.has("leagues")).toBe(true);
    expect(declaredTags.has("tournaments")).toBe(true);
    expect(declaredTags.has("scoreboard")).toBe(true);
    expect(declaredTags.has("support")).toBe(true);
    expect(declaredTags.has("Admin")).toBe(true);
    expect(declaredTags.has("identity")).toBe(true);
    expect(declaredTags.has("wallet")).toBe(true);
    expect(declaredTags.has("notifications")).toBe(true);
    expect(declaredTags.has("billing")).toBe(true);
    expect(declaredTags.has("uploads")).toBe(true);
    expect(declaredTags.has("system")).toBe(true);
    expect(declaredTags.has("webhooks")).toBe(true);

    const paths = spec.paths ?? {};
    expect(paths["/api/v1/identity/me"]?.get).toBeDefined();
    expect(paths["/api/v1/identity/me/sync"]?.post).toBeDefined();
    expect(paths["/api/v1/identity/reconcile-deleted"]?.post).toBeDefined();
    expect(paths["/api/v1/profiles"]?.get).toBeDefined();
    expect(paths["/api/v1/profiles"]?.post).toBeDefined();
    expect(paths["/api/v1/profiles/username-availability"]?.get).toBeDefined();
    expect(paths["/api/v1/profiles/me"]?.get).toBeDefined();
    expect(paths["/api/v1/profiles/me"]?.put).toBeDefined();
    expect(paths["/api/v1/profiles/me"]?.patch).toBeDefined();
    expect(paths["/api/v1/profiles/me/followers/{username}"]?.delete).toBeDefined();
    expect(paths["/api/v1/profiles/{username}"]?.get).toBeDefined();
    expect(paths["/api/v1/profiles/{username}/follow"]?.post).toBeDefined();
    expect(paths["/api/v1/profiles/{username}/follow"]?.delete).toBeDefined();
    expect(paths["/api/v1/profiles/{username}/followers"]?.get).toBeDefined();
    expect(paths["/api/v1/profiles/{username}/following"]?.get).toBeDefined();
    expect(
      paths["/api/v1/clubs/"]?.get ?? paths["/api/v1/clubs"]?.get
    ).toBeDefined();
    expect(paths["/api/v1/clubs/mine"]?.get).toBeDefined();
    expect(paths["/api/v1/clubs/memberships/me"]?.get).toBeDefined();
    expect(paths["/api/v1/clubs/announcements/feed"]?.get).toBeDefined();
    expect(paths["/api/v1/clubs/{id}/announcements"]?.get).toBeDefined();
    expect(paths["/api/v1/clubs/{id}/announcements"]?.post).toBeDefined();
    expect(paths["/api/v1/clubs/{clubId}/messages"]?.get).toBeDefined();
    expect(paths["/api/v1/clubs/{clubId}/messages"]?.post).toBeDefined();
    expect(paths["/api/v1/clubs/{clubId}/messages/{messageId}"]?.delete).toBeDefined();
    expect(
      paths["/api/v1/clubs/{id}/announcements/{announcementId}"]?.patch
    ).toBeDefined();
    expect(
      paths["/api/v1/clubs/{id}/announcements/{announcementId}"]?.delete
    ).toBeDefined();
    expect(
      paths["/api/v1/clubs/"]?.post ?? paths["/api/v1/clubs"]?.post
    ).toBeDefined();
    expect(paths["/api/v1/clubs/{id}"]?.get).toBeDefined();
    expect(paths["/api/v1/clubs/{id}/deactivate"]?.post).toBeDefined();
    expect(paths["/api/v1/clubs/{id}/join"]?.post).toBeDefined();
    expect(paths["/api/v1/clubs/{id}/members/{userId}"]?.put).toBeDefined();
    expect(
      paths["/api/v1/events/"]?.get ?? paths["/api/v1/events"]?.get
    ).toBeDefined();
    expect(paths["/api/v1/events/tags"]?.get).toBeDefined();
    expect(paths["/api/v1/events/marketplace"]?.get).toBeDefined();
    expect(paths["/api/v1/events/mine"]?.get).toBeDefined();
    expect(
      paths["/api/v1/events/"]?.post ?? paths["/api/v1/events"]?.post
    ).toBeDefined();
    expect(paths["/api/v1/events/{id}"]?.get).toBeDefined();
    expect(paths["/api/v1/events/{id}/publish"]?.post).toBeDefined();
    expect(paths["/api/v1/events/{id}/boost"]?.post).toBeDefined();
    expect(
      paths["/api/v1/leagues/"]?.get ?? paths["/api/v1/leagues"]?.get
    ).toBeDefined();
    expect(paths["/api/v1/leagues/mine"]?.get).toBeDefined();
    expect(paths["/api/v1/leagues/{slugOrId}"]?.get).toBeDefined();
    expect(paths["/api/v1/leagues/{slugOrId}/standings"]?.get).toBeDefined();
    expect(
      paths["/api/v1/leagues/"]?.post ?? paths["/api/v1/leagues"]?.post
    ).toBeDefined();
    expect(paths["/api/v1/leagues/{id}/renew"]?.post).toBeDefined();
    expect(paths["/api/v1/leagues/{id}/players/merge-preview"]?.get).toBeDefined();
    expect(paths["/api/v1/leagues/{id}/players/merge"]?.post).toBeDefined();
    expect(paths["/api/v1/leagues/{id}/stages"]?.post).toBeDefined();
    expect(
      paths["/api/v1/leagues/{id}/stages/{tournamentId}/categories/{categoryId}/results"]
        ?.put
    ).toBeDefined();
    expect(paths["/api/v1/scoreboard/sessions"]?.post).toBeDefined();
    expect(paths["/api/v1/scoreboard/sessions/{id}"]?.get).toBeDefined();
    expect(paths["/api/v1/scoreboard/sessions/{id}/points"]?.post).toBeDefined();
    expect(
      paths["/api/v1/scoreboard/sessions/{id}/broadcast-unlock"]?.post
    ).toBeDefined();
    expect(paths["/api/v1/scoreboard/sessions/{id}/finish"]?.post).toBeDefined();
    expect(paths["/api/v1/scoreboard/history"]?.get).toBeDefined();
    expect(paths["/api/v1/support/tickets"]?.post).toBeDefined();
    expect(paths["/api/v1/support/tickets/my"]?.get).toBeDefined();
    expect(paths["/api/v1/uploads/images"]?.post).toBeDefined();
    expect(paths["/api/v1/admin/tickets"]?.get).toBeDefined();
    expect(paths["/api/v1/admin/tickets/{id}"]?.put).toBeDefined();
    expect(paths["/api/v1/admin/moderate"]?.post).toBeDefined();
    expect(paths["/api/v1/admin/moderation/entities"]?.get).toBeDefined();
    expect(paths["/api/v1/admin/ledger-audit"]?.get).toBeDefined();
    expect(paths["/api/v1/wallet/balance"]?.get).toBeDefined();
    expect(paths["/api/v1/wallet/history"]?.get).toBeDefined();
    expect(
      paths["/api/v1/notifications/"]?.get ?? paths["/api/v1/notifications"]?.get
    ).toBeDefined();
    expect(paths["/api/v1/notifications/unread-count"]?.get).toBeDefined();
    expect(paths["/api/v1/notifications/{id}/read"]?.patch).toBeDefined();
    expect(paths["/api/v1/notifications/read-all"]?.post).toBeDefined();
    expect(paths["/api/v1/notifications/{id}"]?.delete).toBeDefined();
    expect(paths["/api/v1/billing/packages"]?.get).toBeDefined();
    expect(paths["/api/v1/billing/checkout-sessions"]?.post).toBeDefined();
    expect(
      paths["/api/v1/billing/checkout-sessions/{sessionId}/sync"]?.post
    ).toBeDefined();
    expect(paths["/api/v1/webhooks/stripe"]?.post).toBeDefined();

    // Verify every operation tag is registered in top-level OpenAPI tags
    for (const methods of Object.values(paths)) {
      for (const operation of Object.values(methods)) {
        const opTags = Array.isArray(operation.tags) ? operation.tags : [];
        for (const tag of opTags) {
          expect(declaredTags.has(String(tag))).toBe(true);
        }
      }
    }
  });

  it("generates strict JSON Schemas for profile requests and privacy-safe public responses", () => {
    const spec = app.swagger() as {
      paths?: Record<
        string,
        Record<
          string,
          {
            requestBody?: {
              content?: {
                "application/json"?: {
                  schema?: {
                    type?: string;
                    additionalProperties?: boolean;
                    required?: string[];
                    properties?: Record<string, unknown>;
                  };
                };
              };
            };
            responses?: Record<
              string,
              {
                content?: {
                  "application/json"?: {
                    schema?: {
                      type?: string;
                      properties?: Record<string, unknown>;
                    };
                  };
                };
              }
            >;
          }
        >
      >;
    };

    const createBodySchema =
      spec.paths?.["/api/v1/profiles"]?.post?.requestBody?.content?.[
        "application/json"
      ]?.schema;

    expect(createBodySchema?.type).toBe("object");
    expect(createBodySchema?.additionalProperties).toBe(false);
    expect(createBodySchema?.required).toEqual(
      expect.arrayContaining(["username", "country"])
    );
    expect(createBodySchema?.properties).toHaveProperty("instagramUrl");

    const updateBodySchema =
      spec.paths?.["/api/v1/profiles/me"]?.put?.requestBody?.content?.[
        "application/json"
      ]?.schema;
    expect(updateBodySchema?.type).toBe("object");
    expect(updateBodySchema?.additionalProperties).toBe(false);

    const publicResponseProps =
      spec.paths?.["/api/v1/profiles/{username}"]?.get?.responses?.["200"]
        ?.content?.["application/json"]?.schema?.properties ?? {};

    expect(Object.keys(publicResponseProps).sort()).toEqual([
      "avatarUrl",
      "bestResults",
      "category",
      "city",
      "country",
      "createdAt",
      "description",
      "dominantHand",
      "followersCount",
      "followingCount",
      "fullName",
      "gripStyle",
      "hasNoRating",
      "instagramUrl",
      "isFollowing",
      "playStyle",
      "ratings",
      "state",
      "updatedAt",
      "username",
      "visibility"
    ]);
    expect(publicResponseProps).not.toHaveProperty("userId");
    expect(publicResponseProps).not.toHaveProperty("preferredLocale");
    expect(publicResponseProps).not.toHaveProperty("status");
    expect(publicResponseProps).not.toHaveProperty("address");
    expect(publicResponseProps).not.toHaveProperty("completionRewardGrantedAt");
  });

  it("serves OpenAPI JSON and Swagger UI from /docs", async () => {
    const jsonRes = await app.inject({
      method: "GET",
      url: "/docs/json"
    });
    expect(jsonRes.statusCode).toBe(200);
    const jsonBody = jsonRes.json();
    expect(jsonBody.paths).toHaveProperty("/api/v1/profiles/{username}");
    expect(jsonBody.paths).toHaveProperty("/api/v1/leagues/invites/me");
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/invites/{inviteId}/respond"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/profiles/{username}/rankings"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/{id}/players/{playerId}/invite"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/{id}/players/{playerId}/link"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/{slugOrId}/stages/{tournamentId}/categories/{categoryId}/bracket"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/{id}/stages/{tournamentId}/categories/{categoryId}/bracket/config"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/{id}/stages/{tournamentId}/categories/{categoryId}/bracket/generate"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/{id}/stages/{tournamentId}/categories/{categoryId}/bracket/matches/{matchId}"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/{id}/stages/{tournamentId}/categories/{categoryId}/bracket/publish"
    );
    expect(jsonBody.paths).toHaveProperty("/api/v1/tournaments/mine");
    expect(jsonBody.paths).toHaveProperty("/api/v1/tournaments/{id}");
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/tournaments/{id}/categories/{entryId}/bracket"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/tournaments/{id}/categories/{entryId}/bracket/complete"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/leagues/profiles/me/links/{leaguePlayerId}"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/clubs/profiles/{username}"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/clubs/profiles/me/memberships/{clubId}"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/tournaments/profiles/{username}/results"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/tournaments/profiles/me/results/{participantId}"
    );
    expect(jsonBody.paths).toHaveProperty(
      "/api/v1/tournaments/profiles/me/results/{participantId}/respond"
    );

    const uiRes = await app.inject({
      method: "GET",
      url: "/docs/"
    });
    expect(uiRes.statusCode).toBe(200);
    expect(uiRes.headers["content-type"]).toContain("text/html");
    expect(uiRes.body).toContain("Swagger UI");
  });
});
