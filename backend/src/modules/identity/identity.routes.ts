import type { FastifyInstance } from "fastify";
import { SENSITIVE_RATE_LIMIT } from "../../plugins/rate-limit.js";
import { IdentityController } from "./identity.controller.js";
import { PrismaIdentityRepository } from "./identity.repository.js";
import {
  createIdentityProfileRouteSchema,
  deleteIdentityProfileRouteSchema,
  getCurrentIdentityRouteSchema,
  getIdentityProfileRouteSchema,
  listIdentityProfilesRouteSchema,
  updateIdentityProfileRouteSchema
} from "./identity.schemas.js";
import { IdentityService } from "./identity.service.js";

export const registerIdentityRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const identityRepository = new PrismaIdentityRepository(app.prisma);
  const identityService = new IdentityService(identityRepository);
  const identityController = new IdentityController(identityService);

  app.get(
    "/me",
    {
      preHandler: app.requireAuth,
      schema: getCurrentIdentityRouteSchema
    },
    identityController.getCurrentUser
  );

  app.post(
    "/profiles",
    {
      schema: createIdentityProfileRouteSchema,
      config: { rateLimit: SENSITIVE_RATE_LIMIT }
    },
    identityController.createProfile
  );

  app.get(
    "/profiles",
    {
      schema: listIdentityProfilesRouteSchema,
      config: { rateLimit: SENSITIVE_RATE_LIMIT }
    },
    identityController.listProfiles
  );

  app.get(
    "/profiles/:userId",
    {
      schema: getIdentityProfileRouteSchema,
      config: { rateLimit: SENSITIVE_RATE_LIMIT }
    },
    identityController.getProfileByUserId
  );

  app.patch(
    "/profiles/:userId",
    {
      schema: updateIdentityProfileRouteSchema,
      config: { rateLimit: SENSITIVE_RATE_LIMIT }
    },
    identityController.updateProfile
  );

  app.delete(
    "/profiles/:userId",
    {
      schema: deleteIdentityProfileRouteSchema,
      config: { rateLimit: SENSITIVE_RATE_LIMIT }
    },
    identityController.deleteIdentity
  );
};
