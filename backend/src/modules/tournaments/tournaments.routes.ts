import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { createLeaguesTournamentsServiceForApp } from "../leagues/leagues.routes.js";
import { TournamentManagersRepository } from "./tournament-managers.repository.js";
import { TournamentManagersService } from "./tournament-managers.service.js";
import { TournamentUmpiresRepository } from "./tournament-umpires.repository.js";
import { TournamentUmpiresService } from "./tournament-umpires.service.js";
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
  grantTournamentManagerSchema,
  listTournamentManagersSchema,
  revokeTournamentManagerSchema,
  tournamentUmpireRouteSchema,
  updateTournamentUmpireRouteSchema,
  listMyUmpireMatchesRouteSchema,
  submitUmpireResultRouteSchema,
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
    const management = new TournamentManagersService(new TournamentManagersRepository(app.prisma));
    const umpires = new TournamentUmpiresService(
      new TournamentUmpiresRepository(app.prisma),
      service,
      createLeaguesTournamentsServiceForApp(app)
    );
    const typed = protectedApp.withTypeProvider<ZodTypeProvider>();
    typed.get("/:id/managers", { schema: listTournamentManagersSchema }, async (request) =>
      management.list(request.params.id, request.authUser));
    typed.post("/:id/managers", { schema: grantTournamentManagerSchema }, async (request) =>
      management.grant(request.params.id, request.authUser, request.body.username));
    typed.delete("/:id/managers/:userId", { schema: revokeTournamentManagerSchema }, async (request) =>
      management.revoke(request.params.id, request.authUser, request.params.userId));
    typed.get("/:id/matches/:matchId/umpire", { schema: tournamentUmpireRouteSchema }, async (request) =>
      umpires.getAssignment(request.params.id, request.params.matchId, request.authUser));
    typed.put("/:id/matches/:matchId/umpire", { schema: updateTournamentUmpireRouteSchema }, async (request) =>
      umpires.updateAssignment(request.params.id, request.params.matchId, request.body, request.authUser));
    typed.get("/me/umpire-assignments", { schema: listMyUmpireMatchesRouteSchema }, async (request) =>
      umpires.listMine(request.authUser, request.query.offset, request.query.tournamentId));
    typed.post("/:id/matches/:matchId/umpire-result", { schema: submitUmpireResultRouteSchema }, async (request) =>
      umpires.submitManual(request.params.id, request.params.matchId, request.authUser, request.body));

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
