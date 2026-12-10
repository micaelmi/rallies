import type { FastifyInstance } from "fastify";
import { createNotificationsServiceForApp } from "../notifications/notifications.routes.js";
import { PrismaWalletRepository } from "../wallet/wallet.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { ClubsController } from "./clubs.controller.js";
import { PrismaClubsRepository } from "./clubs.repository.js";
import {
  archiveClubRouteSchema,
  createClubRouteSchema,
  deactivateClubRouteSchema,
  getClubByIdRouteSchema,
  joinClubRouteSchema,
  listOwnedClubsRouteSchema,
  searchClubsRouteSchema,
  updateClubMemberRouteSchema,
  updateClubRouteSchema
} from "./clubs.schemas.js";
import { ClubsService } from "./clubs.service.js";

export const createClubsServiceForApp = (app: FastifyInstance): ClubsService => {
  const clubsRepository = new PrismaClubsRepository(app.prisma);
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const walletService = new WalletService(walletRepository);
  const notificationsService = createNotificationsServiceForApp(app);
  return new ClubsService(clubsRepository, walletService, notificationsService);
};

export const registerClubsRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const clubsService = createClubsServiceForApp(app);
  const clubsController = new ClubsController(clubsService);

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
  });
};
