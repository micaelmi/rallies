import type { FastifyInstance } from "fastify";
import { createNotificationsServiceForApp } from "../notifications/notifications.routes.js";
import { PrismaProfilesRepository } from "../profiles/profiles.repository.js";
import { ProfilesService } from "../profiles/profiles.service.js";
import { PrismaWalletRepository } from "../wallet/wallet.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { ClubAnnouncementsController } from "./clubs.announcements.controller.js";
import { PrismaClubAnnouncementsRepository } from "./clubs.announcements.repository.js";
import {
  createClubAnnouncementRouteSchema,
  deleteClubAnnouncementRouteSchema,
  listClubAnnouncementsFeedRouteSchema,
  listClubAnnouncementsRouteSchema,
  updateClubAnnouncementRouteSchema
} from "./clubs.announcements.schemas.js";
import { ClubAnnouncementsService } from "./clubs.announcements.service.js";
import type {
  CreateClubAnnouncementInput,
  ListClubAnnouncementsFeedQuery,
  ListClubAnnouncementsQuery,
  UpdateClubAnnouncementInput
} from "./clubs.announcements.types.js";
import { ClubsController } from "./clubs.controller.js";
import { PrismaClubsRepository } from "./clubs.repository.js";
import {
  archiveClubRouteSchema,
  changeClubPlanRouteSchema,
  createClubRouteSchema,
  deactivateClubRouteSchema,
  getClubByIdRouteSchema,
  getProfileClubsRouteSchema,
  joinClubRouteSchema,
  listMyClubMembershipsRouteSchema,
  listOwnedClubsRouteSchema,
  searchClubsRouteSchema,
  updateClubMemberRouteSchema,
  updateClubRouteSchema,
  updateMyClubVisibilityRouteSchema
} from "./clubs.schemas.js";
import { ClubsService } from "./clubs.service.js";

export const createClubsServiceForApp = (app: FastifyInstance): ClubsService => {
  const clubsRepository = new PrismaClubsRepository(app.prisma);
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const walletService = new WalletService(walletRepository);
  const notificationsService = createNotificationsServiceForApp(app);
  const profilesRepository = new PrismaProfilesRepository(app.prisma);
  const profilesService = new ProfilesService(profilesRepository);
  return new ClubsService(
    clubsRepository,
    walletService,
    notificationsService,
    profilesService
  );
};

export const registerClubsRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const clubsService = createClubsServiceForApp(app);
  const clubsController = new ClubsController(clubsService);
  const announcementsRepository = new PrismaClubAnnouncementsRepository(
    app.prisma
  );
  const notificationsService = createNotificationsServiceForApp(app);
  const announcementsService = new ClubAnnouncementsService(
    announcementsRepository,
    notificationsService
  );
  const announcementsController = new ClubAnnouncementsController(
    announcementsService
  );

  app.get(
    "/",
    {
      schema: searchClubsRouteSchema
    },
    clubsController.searchClubs
  );

  app.get(
    "/mine",
    {
      preHandler: app.requireAuth,
      schema: listOwnedClubsRouteSchema
    },
    clubsController.listOwnedClubs
  );

  app.get(
    "/memberships/me",
    {
      preHandler: app.requireAuth,
      schema: listMyClubMembershipsRouteSchema
    },
    clubsController.listMemberClubs
  );

  app.get<{ Params: { username: string } }>(
    "/profiles/:username",
    {
      preHandler: app.optionalAuth,
      schema: getProfileClubsRouteSchema
    },
    clubsController.listProfileClubs
  );

  app.patch<{
    Params: { clubId: string };
    Body: { showOnProfile: boolean };
  }>(
    "/profiles/me/memberships/:clubId",
    {
      preHandler: app.requireAuth,
      schema: updateMyClubVisibilityRouteSchema
    },
    clubsController.updateMyClubVisibility
  );

  app.get<{ Querystring: ListClubAnnouncementsFeedQuery }>(
    "/announcements/feed",
    {
      preHandler: app.requireAuth,
      schema: listClubAnnouncementsFeedRouteSchema
    },
    announcementsController.listFeed
  );

  app.get<{
    Params: { id: string };
    Querystring: ListClubAnnouncementsQuery;
  }>(
    "/:id/announcements",
    {
      preHandler: app.optionalAuth,
      schema: listClubAnnouncementsRouteSchema
    },
    announcementsController.listClubAnnouncements
  );

  app.get<{ Params: { id: string } }>(
    "/:id",
    {
      preHandler: app.optionalAuth,
      schema: getClubByIdRouteSchema
    },
    clubsController.getClubById
  );

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.post(
      "/",
      {
        schema: createClubRouteSchema
      },
      clubsController.createClub
    );

    protectedApp.patch(
      "/:id",
      {
        schema: updateClubRouteSchema
      },
      clubsController.updateClub
    );

    protectedApp.post(
      "/:id/plan",
      {
        schema: changeClubPlanRouteSchema
      },
      clubsController.changeClubPlan
    );

    protectedApp.post(
      "/:id/deactivate",
      {
        schema: deactivateClubRouteSchema
      },
      clubsController.deactivateClub
    );

    protectedApp.delete(
      "/:id",
      {
        schema: archiveClubRouteSchema
      },
      clubsController.archiveClub
    );

    protectedApp.post(
      "/:id/join",
      {
        schema: joinClubRouteSchema
      },
      clubsController.requestMembership
    );

    protectedApp.put(
      "/:id/members/:userId",
      {
        schema: updateClubMemberRouteSchema
      },
      clubsController.updateMember
    );

    protectedApp.post<{
      Params: { id: string };
      Body: CreateClubAnnouncementInput;
    }>(
      "/:id/announcements",
      {
        schema: createClubAnnouncementRouteSchema
      },
      announcementsController.createAnnouncement
    );

    protectedApp.patch<{
      Params: { id: string; announcementId: string };
      Body: UpdateClubAnnouncementInput;
    }>(
      "/:id/announcements/:announcementId",
      {
        schema: updateClubAnnouncementRouteSchema
      },
      announcementsController.updateAnnouncement
    );

    protectedApp.delete<{
      Params: { id: string; announcementId: string };
    }>(
      "/:id/announcements/:announcementId",
      {
        schema: deleteClubAnnouncementRouteSchema
      },
      announcementsController.deleteAnnouncement
    );
  });
};
