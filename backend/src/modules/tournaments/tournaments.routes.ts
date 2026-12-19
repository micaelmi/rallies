import type { FastifyInstance } from "fastify";
import { createNotificationsServiceForApp } from "../notifications/notifications.routes.js";
import { PrismaProfilesRepository } from "../profiles/profiles.repository.js";
import { ProfilesService } from "../profiles/profiles.service.js";
import { PrismaScoreboardRepository } from "../scoreboard/scoreboard.repository.js";
import { PrismaWalletRepository } from "../wallet/wallet.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { StandaloneTournamentsController } from "./tournaments.controller.js";
import { PrismaStandaloneTournamentsRepository } from "./tournaments.repository.js";
import {
  advanceStandaloneKnockoutRouteSchema,
  attachStandaloneScoreboardRouteSchema,
  completeStandaloneBracketRouteSchema,
  configureStandaloneBracketRouteSchema,
  createStandaloneCategoryRouteSchema,
  createStandaloneTournamentRouteSchema,
  deleteStandaloneCategoryRouteSchema,
  deleteStandaloneTournamentRouteSchema,
  generateStandaloneBracketRouteSchema,
  getProfileTournamentResultsRouteSchema,
  getStandaloneBracketRouteSchema,
  getStandaloneTournamentRouteSchema,
  listMyTournamentsRouteSchema,
  replaceStandaloneParticipantsRouteSchema,
  respondTournamentInviteRouteSchema,
  saveStandaloneTiebreakRouteSchema,
  searchTournamentsRouteSchema,
  syncStandaloneScoreboardRouteSchema,
  updateMyTournamentResultVisibilityRouteSchema,
  updateStandaloneCategoryRouteSchema,
  updateStandaloneMatchRouteSchema,
  updateStandaloneParticipantRouteSchema,
  updateStandaloneTournamentRouteSchema
} from "./tournaments.schemas.js";
import { StandaloneTournamentsService } from "./tournaments.service.js";

export const createStandaloneTournamentsServiceForApp = (
  app: FastifyInstance
): StandaloneTournamentsService => {
  const repository = new PrismaStandaloneTournamentsRepository(app.prisma);
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const walletService = new WalletService(walletRepository);
  const scoreboardRepository = new PrismaScoreboardRepository(app.prisma);
  const profilesRepository = new PrismaProfilesRepository(app.prisma);
  const profilesService = new ProfilesService(profilesRepository);
  const notificationsService = createNotificationsServiceForApp(app);
  return new StandaloneTournamentsService(
    repository,
    walletService,
    scoreboardRepository,
    profilesService,
    notificationsService
  );
};

export const registerTournamentsRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const service = createStandaloneTournamentsServiceForApp(app);
  const controller = new StandaloneTournamentsController(service);

  app.get(
    "/",
    {
      schema: searchTournamentsRouteSchema
    },
    controller.searchPublic
  );

  app.get(
    "/mine",
    {
      preHandler: app.requireAuth,
      schema: listMyTournamentsRouteSchema
    },
    controller.listMine
  );

  app.get<{ Params: { username: string } }>(
    "/profiles/:username/results",
    {
      preHandler: app.optionalAuth,
      schema: getProfileTournamentResultsRouteSchema
    },
    controller.listProfileResults
  );

  app.patch<{
    Params: { participantId: string };
    Body: { showOnProfile: boolean };
  }>(
    "/profiles/me/results/:participantId",
    {
      preHandler: app.requireAuth,
      schema: updateMyTournamentResultVisibilityRouteSchema
    },
    controller.updateMyResultVisibility
  );

  app.post<{
    Params: { participantId: string };
    Body: { action: "ACCEPT" | "DECLINE" };
  }>(
    "/profiles/me/results/:participantId/respond",
    {
      preHandler: app.requireAuth,
      schema: respondTournamentInviteRouteSchema
    },
    controller.respondToInvite
  );

  app.get<{ Params: { id: string } }>(
    "/:id",
    {
      preHandler: app.optionalAuth,
      schema: getStandaloneTournamentRouteSchema
    },
    controller.getDetail
  );

  app.get<{ Params: { id: string; entryId: string } }>(
    "/:id/categories/:entryId/bracket",
    {
      preHandler: app.optionalAuth,
      schema: getStandaloneBracketRouteSchema
    },
    controller.getBracket
  );

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.post(
      "/",
      { schema: createStandaloneTournamentRouteSchema },
      controller.createTournament
    );

    protectedApp.patch(
      "/:id",
      { schema: updateStandaloneTournamentRouteSchema },
      controller.updateTournament
    );

    protectedApp.delete(
      "/:id",
      { schema: deleteStandaloneTournamentRouteSchema },
      controller.deleteTournament
    );

    protectedApp.post(
      "/:id/categories",
      { schema: createStandaloneCategoryRouteSchema },
      controller.createCategory
    );

    protectedApp.patch(
      "/:id/categories/:entryId",
      { schema: updateStandaloneCategoryRouteSchema },
      controller.updateCategory
    );

    protectedApp.delete(
      "/:id/categories/:entryId",
      { schema: deleteStandaloneCategoryRouteSchema },
      controller.deleteCategory
    );

    protectedApp.put(
      "/:id/categories/:entryId/bracket/config",
      { schema: configureStandaloneBracketRouteSchema },
      controller.configureBracket
    );

    protectedApp.put(
      "/:id/categories/:entryId/bracket/participants",
      { schema: replaceStandaloneParticipantsRouteSchema },
      controller.replaceParticipants
    );

    protectedApp.patch(
      "/:id/categories/:entryId/participants/:participantId",
      { schema: updateStandaloneParticipantRouteSchema },
      controller.updateParticipant
    );

    protectedApp.post(
      "/:id/categories/:entryId/bracket/generate",
      { schema: generateStandaloneBracketRouteSchema },
      controller.generateDraw
    );

    protectedApp.patch(
      "/:id/categories/:entryId/bracket/groups/:groupId/tiebreak",
      { schema: saveStandaloneTiebreakRouteSchema },
      controller.saveGroupTiebreak
    );

    protectedApp.post(
      "/:id/categories/:entryId/bracket/advance-knockout",
      { schema: advanceStandaloneKnockoutRouteSchema },
      controller.advanceToKnockout
    );

    protectedApp.patch(
      "/:id/categories/:entryId/bracket/matches/:matchId",
      { schema: updateStandaloneMatchRouteSchema },
      controller.updateMatchScore
    );

    protectedApp.post(
      "/:id/categories/:entryId/bracket/matches/:matchId/scoreboard",
      { schema: attachStandaloneScoreboardRouteSchema },
      controller.attachScoreboardSession
    );

    protectedApp.post(
      "/:id/categories/:entryId/bracket/matches/:matchId/sync-scoreboard",
      { schema: syncStandaloneScoreboardRouteSchema },
      controller.syncScoreboardMatch
    );

    protectedApp.post(
      "/:id/categories/:entryId/bracket/complete",
      { schema: completeStandaloneBracketRouteSchema },
      controller.completeCategory
    );
  });
};
