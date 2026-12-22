import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  addLeagueMemberBodySchema,
  createCategoryBodySchema,
  createLeagueBodySchema,
  createPlayerBodySchema,
  createPointSchemeBodySchema,
  createSeasonBodySchema,
  createStageBodySchema,
  inviteLeaguePlayerBodySchema,
  listMyInvitesQuerySchema,
  listPlayersQuerySchema,
  mergePlayersBodySchema,
  mergePreviewQuerySchema,
  renewLeagueBodySchema,
  respondLeagueInviteBodySchema,
  saveStageCategoryResultsBodySchema,
  searchLeaguesQuerySchema,
  standingsQuerySchema,
  updateCategoryBodySchema,
  updateLeagueBodySchema,
  updateLeagueProfileLinkVisibilityBodySchema,
  updatePlayerBodySchema,
  updatePointSchemeBodySchema,
  updateSeasonBodySchema,
  updateStageBodySchema
} from "./leagues.schemas.js";
import type { LeaguesService } from "./leagues.service.js";

const getAuthenticatedUserId = (request: FastifyRequest): string => {
  const userId = request.authUser?.userId;
  if (!userId) {
    throw new AppError({
      code: "AUTHENTICATION_REQUIRED",
      messageKey: "errors.auth.authentication_required",
      statusCode: 401
    });
  }
  return userId;
};

const getRequester = (request: FastifyRequest) => ({
  userId: request.authUser?.userId,
  role: request.authUser?.role
});

export class LeaguesController {
  public listManagers = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => reply.status(200).send(await this.leaguesService.listManagers(request.params.id, getRequester(request)));
  public constructor(private readonly leaguesService: LeaguesService) {}

  public searchLeagues = async (
    request: FastifyRequest<{
      Querystring: z.infer<typeof searchLeaguesQuerySchema>;
    }>,
    reply: FastifyReply
  ) => {
    const result = await this.leaguesService.searchPublicLeagues(request.query);
    return reply.status(200).send(result);
  };

  public listMyLeagues = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const userId = getAuthenticatedUserId(request);
    const result = await this.leaguesService.listManagedLeagues(userId);
    return reply.status(200).send(result);
  };

  public getLeague = async (
    request: FastifyRequest<{ Params: { slugOrId: string } }>,
    reply: FastifyReply
  ) => {
    const league = await this.leaguesService.getLeague(
      request.params.slugOrId,
      getRequester(request)
    );
    return reply.status(200).send(league);
  };

  public getStandings = async (
    request: FastifyRequest<{
      Params: { slugOrId: string };
      Querystring: z.infer<typeof standingsQuerySchema>;
    }>,
    reply: FastifyReply
  ) => {
    const standings = await this.leaguesService.getStandings(
      request.params.slugOrId,
      getRequester(request),
      request.query
    );
    return reply.status(200).send(standings);
  };

  public createLeague = async (
    request: FastifyRequest<{
      Body: z.infer<typeof createLeagueBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    const userId = getAuthenticatedUserId(request);
    const league = await this.leaguesService.createLeague(userId, request.body);
    return reply.status(201).send(league);
  };

  public renewLeague = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof renewLeagueBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const league = await this.leaguesService.renewLeague(
      request.params.id,
      getRequester(request),
      request.body.idempotencyKey
    );
    return reply.status(200).send(league);
  };

  public updateLeague = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof updateLeagueBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const league = await this.leaguesService.updateLeague(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(league);
  };

  public addMember = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof addLeagueMemberBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const member = await this.leaguesService.addMember(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(201).send(member);
  };

  public removeMember = async (
    request: FastifyRequest<{
      Params: { id: string; userId: string };
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    await this.leaguesService.removeMember(
      request.params.id,
      request.params.userId,
      getRequester(request)
    );
    return reply.status(204).send();
  };

  public createSeason = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof createSeasonBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const season = await this.leaguesService.createSeason(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(201).send(season);
  };

  public updateSeason = async (
    request: FastifyRequest<{
      Params: { id: string; seasonId: string };
      Body: z.infer<typeof updateSeasonBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const season = await this.leaguesService.updateSeason(
      request.params.id,
      request.params.seasonId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(season);
  };

  public createCategory = async (
    request: FastifyRequest<{
      Params: { id: string; seasonId: string };
      Body: z.infer<typeof createCategoryBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const category = await this.leaguesService.createCategory(
      request.params.id,
      request.params.seasonId,
      getRequester(request),
      {
        code: request.body.code,
        name: request.body.name,
        description: request.body.description ?? null,
        displayOrder: request.body.displayOrder,
        awardsYearEndPrizes: request.body.awardsYearEndPrizes,
        matchFormat: request.body.matchFormat
      }
    );
    return reply.status(201).send(category);
  };

  public updateCategory = async (
    request: FastifyRequest<{
      Params: { id: string; seasonId: string; categoryId: string };
      Body: z.infer<typeof updateCategoryBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const category = await this.leaguesService.updateCategory(
      request.params.id,
      request.params.seasonId,
      request.params.categoryId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(category);
  };

  public deleteCategory = async (
    request: FastifyRequest<{
      Params: { id: string; seasonId: string; categoryId: string };
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    await this.leaguesService.deleteCategory(
      request.params.id,
      request.params.seasonId,
      request.params.categoryId,
      getRequester(request)
    );
    return reply.status(204).send();
  };

  public createPointScheme = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof createPointSchemeBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const scheme = await this.leaguesService.createPointScheme(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(201).send(scheme);
  };

  public updatePointScheme = async (
    request: FastifyRequest<{
      Params: { id: string; schemeId: string };
      Body: z.infer<typeof updatePointSchemeBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const scheme = await this.leaguesService.updatePointScheme(
      request.params.id,
      request.params.schemeId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(scheme);
  };

  public listPlayers = async (
    request: FastifyRequest<{
      Params: { id: string };
      Querystring: z.infer<typeof listPlayersQuerySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.listPlayers(
      request.params.id,
      getRequester(request),
      request.query.search
    );
    return reply.status(200).send(result);
  };

  public createPlayer = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof createPlayerBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const player = await this.leaguesService.createPlayer(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(201).send(player);
  };

  public updatePlayer = async (
    request: FastifyRequest<{
      Params: { id: string; playerId: string };
      Body: z.infer<typeof updatePlayerBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const player = await this.leaguesService.updatePlayer(
      request.params.id,
      request.params.playerId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(player);
  };

  public getMergePreview = async (
    request: FastifyRequest<{
      Params: { id: string };
      Querystring: z.infer<typeof mergePreviewQuerySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const preview = await this.leaguesService.getMergePreview(
      request.params.id,
      getRequester(request),
      request.query.sourcePlayerId,
      request.query.targetPlayerId
    );
    return reply.status(200).send(preview);
  };

  public mergePlayers = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof mergePlayersBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.mergePlayers(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(result);
  };

  public createStage = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof createStageBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const stage = await this.leaguesService.createStage(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(201).send(stage);
  };

  public updateStage = async (
    request: FastifyRequest<{
      Params: { id: string; tournamentId: string };
      Body: z.infer<typeof updateStageBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const stage = await this.leaguesService.updateStage(
      request.params.id,
      request.params.tournamentId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(stage);
  };

  public deleteLeague = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.deleteLeague(
      request.params.id,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public deleteSeason = async (
    request: FastifyRequest<{ Params: { id: string; seasonId: string } }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.deleteSeason(
      request.params.id,
      request.params.seasonId,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public deleteStage = async (
    request: FastifyRequest<{ Params: { id: string; tournamentId: string } }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.deleteStage(
      request.params.id,
      request.params.tournamentId,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public deletePlayer = async (
    request: FastifyRequest<{ Params: { id: string; playerId: string } }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.deletePlayer(
      request.params.id,
      request.params.playerId,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public getStageCategoryResults = async (
    request: FastifyRequest<{
      Params: { id: string; tournamentId: string; categoryId: string };
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const entry = await this.leaguesService.getStageCategoryResults(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      getRequester(request)
    );
    return reply.status(200).send(entry);
  };

  public saveStageCategoryResults = async (
    request: FastifyRequest<{
      Params: { id: string; tournamentId: string; categoryId: string };
      Body: z.infer<typeof saveStageCategoryResultsBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const entry = await this.leaguesService.saveStageCategoryResults(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(entry);
  };

  public invitePlayer = async (
    request: FastifyRequest<{
      Params: { id: string; playerId: string };
      Body: z.infer<typeof inviteLeaguePlayerBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.invitePlayer(
      request.params.id,
      request.params.playerId,
      getRequester(request),
      request.body
    );
    return reply.status(201).send(result);
  };

  public unlinkPlayer = async (
    request: FastifyRequest<{
      Params: { id: string; playerId: string };
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const player = await this.leaguesService.unlinkPlayer(
      request.params.id,
      request.params.playerId,
      getRequester(request)
    );
    return reply.status(200).send(player);
  };

  public listMyInvites = async (
    request: FastifyRequest<{
      Querystring: z.infer<typeof listMyInvitesQuerySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.listMyInvites(
      getRequester(request),
      request.query.status
    );
    return reply.status(200).send(result);
  };

  public respondToInvite = async (
    request: FastifyRequest<{
      Params: { inviteId: string };
      Body: z.infer<typeof respondLeagueInviteBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.leaguesService.respondToInvite(
      request.params.inviteId,
      getRequester(request),
      request.body.action
    );
    return reply.status(200).send(result);
  };

  public getProfileLeagueRankings = async (
    request: FastifyRequest<{
      Params: { username: string };
    }>,
    reply: FastifyReply
  ) => {
    const result = await this.leaguesService.getProfileLeagueRankings(
      request.params.username,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public updateMyProfileLinkVisibility = async (
    request: FastifyRequest<{
      Params: { leaguePlayerId: string };
      Body: z.infer<typeof updateLeagueProfileLinkVisibilityBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const updated = await this.leaguesService.updateMyProfileLinkVisibility(
      request.params.leaguePlayerId,
      getRequester(request),
      request.body.showOnProfile
    );
    return reply.status(200).send(updated);
  };
}
