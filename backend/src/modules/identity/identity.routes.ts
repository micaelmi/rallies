import { createClerkClient } from "@clerk/backend";
import type { FastifyInstance } from "fastify";
import { SENSITIVE_RATE_LIMIT } from "../../plugins/rate-limit.js";
import { IdentityController, type FetchClerkProfileFieldsFn } from "./identity.controller.js";
import { PrismaIdentityRepository } from "./identity.repository.js";
import {
  createIdentityProfileRouteSchema,
  deleteIdentityProfileRouteSchema,
  getCurrentIdentityRouteSchema,
  getIdentityProfileRouteSchema,
  listIdentityProfilesRouteSchema,
  reconcileDeletedClerkUserRouteSchema,
  syncCurrentIdentityRouteSchema,
  updateIdentityProfileRouteSchema
} from "./identity.schemas.js";
import {
  IdentityService,
  isClerkNotFoundError,
  normalizeClerkFullName,
  type VerifyClerkUserExistsFn
} from "./identity.service.js";
import type {
  ReconcileDeletedClerkUserInput,
  SyncCurrentIdentityInput
} from "./identity.types.js";

export const registerIdentityRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const identityRepository = new PrismaIdentityRepository(app.prisma);
  const identityService = new IdentityService(identityRepository);
  const fetchClerkProfileFields: FetchClerkProfileFieldsFn | undefined =
    app.config?.CLERK_SECRET_KEY
      ? async (clerkUserId: string) => {
          const clerk = createClerkClient({
            secretKey: app.config.CLERK_SECRET_KEY!
          });
          const user = await clerk.users.getUser(clerkUserId);
          return {
            firstName: user.firstName ?? null,
            lastName: user.lastName ?? null,
            fullName: normalizeClerkFullName(user.firstName, user.lastName, null),
            avatarUrl: user.imageUrl ?? null
          };
        }
      : undefined;

  const verifyClerkUserExists: VerifyClerkUserExistsFn | undefined =
    app.config?.CLERK_SECRET_KEY
      ? async (clerkUserId: string) => {
          try {
            const clerk = createClerkClient({
              secretKey: app.config.CLERK_SECRET_KEY!
            });
            await clerk.users.getUser(clerkUserId);
            return true;
          } catch (error) {
            return !isClerkNotFoundError(error);
          }
        }
      : undefined;

  const identityController = new IdentityController(
    identityService,
    fetchClerkProfileFields,
    verifyClerkUserExists
  );

  app.get(
    "/me",
    {
      preHandler: app.requireAuth,
      schema: getCurrentIdentityRouteSchema
    },
    identityController.getCurrentUser
  );

  app.post<{ Body: SyncCurrentIdentityInput }>(
    "/me/sync",
    {
      preHandler: app.requireAuth,
      schema: syncCurrentIdentityRouteSchema
    },
    identityController.syncCurrentUser
  );

  app.post<{ Body: ReconcileDeletedClerkUserInput }>(
    "/reconcile-deleted",
    {
      schema: reconcileDeletedClerkUserRouteSchema,
      config: { rateLimit: SENSITIVE_RATE_LIMIT }
    },
    identityController.reconcileDeletedClerkUser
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
