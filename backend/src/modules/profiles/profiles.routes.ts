import type { FastifyInstance } from "fastify";
import { createNotificationsServiceForApp } from "../notifications/notifications.routes.js";
import { PrismaWalletRepository } from "../wallet/wallet.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { ProfilesController } from "./profiles.controller.js";
import { PrismaProfilesRepository } from "./profiles.repository.js";
import {
  createProfileRouteSchema,
  followProfileRouteSchema,
  getOwnProfileRouteSchema,
  getPublicProfileRouteSchema,
  listProfileFollowersRouteSchema,
  listProfileFollowingRouteSchema,
  removeFollowerRouteSchema,
  searchProfilesRouteSchema,
  unfollowProfileRouteSchema,
  updateOwnProfileRouteSchema,
  updateProfileByUsernameRouteSchema,
  usernameAvailabilityRouteSchema
} from "./profiles.schemas.js";
import { ProfilesService } from "./profiles.service.js";
import type {
  ProfileAuthenticatedHeaders,
  PublicProfileParams,
  SearchPublicProfilesQuery,
  UsernameAvailabilityQuery
} from "./profiles.types.js";

export const registerProfilesRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const profilesRepository = new PrismaProfilesRepository(app.prisma);
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const walletService = new WalletService(walletRepository);
  const notificationsService = createNotificationsServiceForApp(app);
  const profilesService = new ProfilesService(
    profilesRepository,
    walletService,
    notificationsService
  );
  const profilesController = new ProfilesController(profilesService);

  app.get<{
    Headers: ProfileAuthenticatedHeaders;
    Querystring: SearchPublicProfilesQuery;
  }>(
    "/profiles",
    {
      preHandler: app.optionalAuth,
      schema: searchProfilesRouteSchema
    },
    profilesController.searchPublicProfiles
  );

  app.get<{
    Headers: ProfileAuthenticatedHeaders;
    Querystring: UsernameAvailabilityQuery;
  }>(
    "/profiles/username-availability",
    {
      preHandler: app.optionalAuth,
      schema: usernameAvailabilityRouteSchema
    },
    profilesController.checkUsernameAvailability
  );

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.post(
      "/profiles",
      {
        schema: createProfileRouteSchema
      },
      profilesController.createProfile
    );

    protectedApp.patch(
      "/profiles/me",
      {
        schema: updateOwnProfileRouteSchema
      },
      profilesController.updateOwnProfile
    );

    protectedApp.put(
      "/profiles/me",
      {
        schema: updateOwnProfileRouteSchema
      },
      profilesController.updateOwnProfile
    );

    protectedApp.get(
      "/profiles/me",
      {
        schema: getOwnProfileRouteSchema
      },
      profilesController.getOwnProfile
    );

    protectedApp.delete<{
      Headers: ProfileAuthenticatedHeaders;
      Params: PublicProfileParams;
    }>(
      "/profiles/me/followers/:username",
      {
        schema: removeFollowerRouteSchema
      },
      profilesController.removeFollower
    );

    protectedApp.post<{
      Headers: ProfileAuthenticatedHeaders;
      Params: PublicProfileParams;
    }>(
      "/profiles/:username/follow",
      {
        schema: followProfileRouteSchema
      },
      profilesController.followProfile
    );

    protectedApp.delete<{
      Headers: ProfileAuthenticatedHeaders;
      Params: PublicProfileParams;
    }>(
      "/profiles/:username/follow",
      {
        schema: unfollowProfileRouteSchema
      },
      profilesController.unfollowProfile
    );

    protectedApp.patch(
      "/profiles/:username",
      {
        schema: updateProfileByUsernameRouteSchema
      },
      profilesController.updateProfileByUsername
    );
  });

  app.get<{
    Headers: ProfileAuthenticatedHeaders;
    Params: PublicProfileParams;
  }>(
    "/profiles/:username/followers",
    {
      preHandler: app.optionalAuth,
      schema: listProfileFollowersRouteSchema
    },
    profilesController.listFollowers
  );

  app.get<{
    Headers: ProfileAuthenticatedHeaders;
    Params: PublicProfileParams;
  }>(
    "/profiles/:username/following",
    {
      preHandler: app.optionalAuth,
      schema: listProfileFollowingRouteSchema
    },
    profilesController.listFollowing
  );

  app.get<{
    Headers: ProfileAuthenticatedHeaders;
    Params: PublicProfileParams;
  }>(
    "/profiles/:username",
    {
      preHandler: app.optionalAuth,
      schema: getPublicProfileRouteSchema
    },
    profilesController.getPublicProfileByUsername
  );
};
