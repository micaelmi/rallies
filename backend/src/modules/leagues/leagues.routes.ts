import type { FastifyInstance } from "fastify";
import { TournamentManagersRepository } from "../tournaments/tournament-managers.repository.js";
import { listLeagueManagersRouteSchema } from "./leagues.schemas.js";
import { createNotificationsServiceForApp } from "../notifications/notifications.routes.js";
import { PrismaProfilesRepository } from "../profiles/profiles.repository.js";
import { ProfilesService } from "../profiles/profiles.service.js";
import { PrismaScoreboardRepository } from "../scoreboard/scoreboard.repository.js";
import { PrismaWalletRepository } from "../wallet/wallet.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { LeaguesController } from "./leagues.controller.js";
import { PrismaLeaguesRepository } from "./leagues.repository.js";
import {
  addLeagueMemberRouteSchema,
  createCategoryRouteSchema,
  createLeagueRouteSchema,
  createPlayerRouteSchema,
  createPointSchemeRouteSchema,
  createSeasonRouteSchema,
  createStageRouteSchema,
  deleteCategoryRouteSchema,
  deleteLeagueRouteSchema,
  deletePlayerRouteSchema,
  deleteSeasonRouteSchema,
  deleteStageRouteSchema,
  getLeagueRouteSchema,
  getLeagueStandingsRouteSchema,
  getProfileLeagueRankingsRouteSchema,
  getStageCategoryResultsRouteSchema,
  inviteLeaguePlayerRouteSchema,
  listMyLeagueInvitesRouteSchema,
  listMyLeaguesRouteSchema,
  listPlayersRouteSchema,
  mergePlayersRouteSchema,
  mergePreviewRouteSchema,
  removeLeagueMemberRouteSchema,
  renewLeagueRouteSchema,
  respondLeagueInviteRouteSchema,
  saveStageCategoryResultsRouteSchema,
  searchLeaguesRouteSchema,
  unlinkLeaguePlayerRouteSchema,
  updateCategoryRouteSchema,
  updateLeagueProfileLinkVisibilityRouteSchema,
  updateLeagueRouteSchema,
  updatePlayerRouteSchema,
  updatePointSchemeRouteSchema,
  updateSeasonRouteSchema,
  updateStageRouteSchema
} from "./leagues.schemas.js";
import { LeaguesService } from "./leagues.service.js";
import { LeaguesTournamentsController } from "./leagues.tournaments.controller.js";
import { PrismaLeaguesTournamentsRepository } from "./leagues.tournaments.repository.js";
import {
  advanceKnockoutRouteSchema,
  attachScoreboardSessionRouteSchema,
  configureBracketRouteSchema,
  generateBracketRouteSchema,
  getBracketRouteSchema,
  publishBracketResultsRouteSchema,
  replaceBracketParticipantsRouteSchema,
  saveGroupTiebreakRouteSchema,
  syncScoreboardMatchRouteSchema,
  updateBracketMatchRouteSchema
} from "./leagues.tournaments.schemas.js";
import { LeaguesTournamentsService } from "./leagues.tournaments.service.js";

export const createLeaguesServiceForApp = (
  app: FastifyInstance
): LeaguesService => {
  const leaguesRepository = new PrismaLeaguesRepository(app.prisma);
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const walletService = new WalletService(walletRepository);
  const profilesRepository = new PrismaProfilesRepository(app.prisma);
  const profilesService = new ProfilesService(profilesRepository);
  const notificationsService = createNotificationsServiceForApp(app);
  return new LeaguesService(
    leaguesRepository,
    walletService,
    profilesService,
    notificationsService,
    new TournamentManagersRepository(app.prisma)
  );
};

export const createLeaguesTournamentsServiceForApp = (
  app: FastifyInstance
): LeaguesTournamentsService => {
  const leaguesRepository = new PrismaLeaguesRepository(app.prisma);
  const tournamentsRepository = new PrismaLeaguesTournamentsRepository(
    app.prisma
  );
  const scoreboardRepository = new PrismaScoreboardRepository(app.prisma);
  return new LeaguesTournamentsService(
    leaguesRepository,
    tournamentsRepository,
    scoreboardRepository,
    new TournamentManagersRepository(app.prisma)
  );
};

export const registerLeaguesRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const leaguesService = createLeaguesServiceForApp(app);
  const controller = new LeaguesController(leaguesService);
  const tournamentsService = createLeaguesTournamentsServiceForApp(app);
  const tournamentsController = new LeaguesTournamentsController(
    tournamentsService
  );

  app.get(
    "/",
    {
      schema: searchLeaguesRouteSchema
    },
    controller.searchLeagues
  );

  app.get(
    "/mine",
    {
      preHandler: app.requireAuth,
      schema: listMyLeaguesRouteSchema
    },
    controller.listMyLeagues
  );

  app.get<{ Querystring: { status: "PENDING" | "ALL" } }>(
    "/invites/me",
    {
      preHandler: app.requireAuth,
      schema: listMyLeagueInvitesRouteSchema
    },
    controller.listMyInvites
  );

  app.post<{
    Params: { inviteId: string };
    Body: { action: "ACCEPT" | "DECLINE" };
  }>(
    "/invites/:inviteId/respond",
    {
      preHandler: app.requireAuth,
      schema: respondLeagueInviteRouteSchema
    },
    controller.respondToInvite
  );

  app.get<{ Params: { username: string } }>(
    "/profiles/:username/rankings",
    {
      preHandler: app.optionalAuth,
      schema: getProfileLeagueRankingsRouteSchema
    },
    controller.getProfileLeagueRankings
  );

  app.patch<{
    Params: { leaguePlayerId: string };
    Body: { showOnProfile: boolean };
  }>(
    "/profiles/me/links/:leaguePlayerId",
    {
      preHandler: app.requireAuth,
      schema: updateLeagueProfileLinkVisibilityRouteSchema
    },
    controller.updateMyProfileLinkVisibility
  );

  app.get<{ Params: { slugOrId: string } }>(
    "/:slugOrId",
    {
      preHandler: app.optionalAuth,
      schema: getLeagueRouteSchema
    },
    controller.getLeague
  );

  app.get<{
    Params: { slugOrId: string };
    Querystring: {
      seasonId?: string;
      categoryId?: string;
      tournamentId?: string;
      search?: string;
    };
  }>(
    "/:slugOrId/standings",
    {
      preHandler: app.optionalAuth,
      schema: getLeagueStandingsRouteSchema
    },
    controller.getStandings
  );

  app.get<{
    Params: { slugOrId: string; tournamentId: string; categoryId: string };
  }>(
    "/:slugOrId/stages/:tournamentId/categories/:categoryId/bracket",
    {
      preHandler: app.optionalAuth,
      schema: getBracketRouteSchema
    },
    tournamentsController.getBracket
  );

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.post(
      "/",
      { schema: createLeagueRouteSchema },
      controller.createLeague
    );

    protectedApp.post(
      "/:id/renew",
      { schema: renewLeagueRouteSchema },
      controller.renewLeague
    );

    protectedApp.patch(
      "/:id",
      { schema: updateLeagueRouteSchema },
      controller.updateLeague
    );

    protectedApp.delete(
      "/:id",
      { schema: deleteLeagueRouteSchema },
      controller.deleteLeague
    );

    protectedApp.post(
      "/:id/members",
      { schema: addLeagueMemberRouteSchema },
      controller.addMember
    );

    protectedApp.get("/:id/members", { schema: listLeagueManagersRouteSchema }, controller.listManagers);

    protectedApp.delete(
      "/:id/members/:userId",
      { schema: removeLeagueMemberRouteSchema },
      controller.removeMember
    );

    protectedApp.post(
      "/:id/seasons",
      { schema: createSeasonRouteSchema },
      controller.createSeason
    );

    protectedApp.patch(
      "/:id/seasons/:seasonId",
      { schema: updateSeasonRouteSchema },
      controller.updateSeason
    );

    protectedApp.delete(
      "/:id/seasons/:seasonId",
      { schema: deleteSeasonRouteSchema },
      controller.deleteSeason
    );

    protectedApp.post(
      "/:id/seasons/:seasonId/categories",
      { schema: createCategoryRouteSchema },
      controller.createCategory
    );

    protectedApp.patch(
      "/:id/seasons/:seasonId/categories/:categoryId",
      { schema: updateCategoryRouteSchema },
      controller.updateCategory
    );

    protectedApp.delete(
      "/:id/seasons/:seasonId/categories/:categoryId",
      { schema: deleteCategoryRouteSchema },
      controller.deleteCategory
    );

    protectedApp.post(
      "/:id/point-schemes",
      { schema: createPointSchemeRouteSchema },
      controller.createPointScheme
    );

    protectedApp.patch(
      "/:id/point-schemes/:schemeId",
      { schema: updatePointSchemeRouteSchema },
      controller.updatePointScheme
    );

    protectedApp.get(
      "/:id/players",
      { schema: listPlayersRouteSchema },
      controller.listPlayers
    );

    protectedApp.post(
      "/:id/players",
      { schema: createPlayerRouteSchema },
      controller.createPlayer
    );

    protectedApp.patch(
      "/:id/players/:playerId",
      { schema: updatePlayerRouteSchema },
      controller.updatePlayer
    );

    protectedApp.delete(
      "/:id/players/:playerId",
      { schema: deletePlayerRouteSchema },
      controller.deletePlayer
    );

    protectedApp.post(
      "/:id/players/:playerId/invite",
      { schema: inviteLeaguePlayerRouteSchema },
      controller.invitePlayer
    );

    protectedApp.delete(
      "/:id/players/:playerId/link",
      { schema: unlinkLeaguePlayerRouteSchema },
      controller.unlinkPlayer
    );

    protectedApp.get(
      "/:id/players/merge-preview",
      { schema: mergePreviewRouteSchema },
      controller.getMergePreview
    );

    protectedApp.post(
      "/:id/players/merge",
      { schema: mergePlayersRouteSchema },
      controller.mergePlayers
    );

    protectedApp.post(
      "/:id/stages",
      { schema: createStageRouteSchema },
      controller.createStage
    );

    protectedApp.patch(
      "/:id/stages/:tournamentId",
      { schema: updateStageRouteSchema },
      controller.updateStage
    );

    protectedApp.delete(
      "/:id/stages/:tournamentId",
      { schema: deleteStageRouteSchema },
      controller.deleteStage
    );

    protectedApp.get(
      "/:id/stages/:tournamentId/categories/:categoryId/results",
      { schema: getStageCategoryResultsRouteSchema },
      controller.getStageCategoryResults
    );

    protectedApp.put(
      "/:id/stages/:tournamentId/categories/:categoryId/results",
      { schema: saveStageCategoryResultsRouteSchema },
      controller.saveStageCategoryResults
    );

    protectedApp.put(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/config",
      { schema: configureBracketRouteSchema },
      tournamentsController.configureBracket
    );

    protectedApp.put(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/participants",
      { schema: replaceBracketParticipantsRouteSchema },
      tournamentsController.replaceParticipants
    );

    protectedApp.post(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/generate",
      { schema: generateBracketRouteSchema },
      tournamentsController.generateDraw
    );

    protectedApp.post(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/advance-knockout",
      { schema: advanceKnockoutRouteSchema },
      tournamentsController.advanceToKnockout
    );

    protectedApp.patch(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/groups/:groupId/tiebreak",
      { schema: saveGroupTiebreakRouteSchema },
      tournamentsController.saveGroupTiebreak
    );

    protectedApp.patch(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/matches/:matchId",
      { schema: updateBracketMatchRouteSchema },
      tournamentsController.updateMatchScore
    );

    protectedApp.post(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/matches/:matchId/scoreboard",
      { schema: attachScoreboardSessionRouteSchema },
      tournamentsController.attachScoreboardSession
    );

    protectedApp.post(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/matches/:matchId/sync-scoreboard",
      { schema: syncScoreboardMatchRouteSchema },
      tournamentsController.syncScoreboardMatch
    );

    protectedApp.post(
      "/:id/stages/:tournamentId/categories/:categoryId/bracket/publish",
      { schema: publishBracketResultsRouteSchema },
      tournamentsController.publishToStandings
    );
  });
};
