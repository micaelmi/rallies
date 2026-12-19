import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  attachScoreboardSessionBodySchema,
  generateBracketBodySchema,
  saveGroupTiebreakBodySchema,
  syncScoreboardBodySchema,
  updateBracketMatchBodySchema
} from "../leagues/leagues.tournaments.schemas.js";
import type {
  configureStandaloneBracketBodySchema,
  createStandaloneCategoryBodySchema,
  createStandaloneTournamentBodySchema,
  replaceStandaloneParticipantsBodySchema,
  respondTournamentInviteBodySchema,
  searchTournamentsQuerySchema,
  updateMyTournamentVisibilityBodySchema,
  updateStandaloneCategoryBodySchema,
  updateStandaloneParticipantBodySchema,
  updateStandaloneTournamentBodySchema
} from "./tournaments.schemas.js";
import type { StandaloneTournamentsService } from "./tournaments.service.js";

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

export class StandaloneTournamentsController {
  public constructor(
    private readonly service: StandaloneTournamentsService
  ) {}

  public searchPublic = async (
    request: FastifyRequest<{
      Querystring: z.infer<typeof searchTournamentsQuerySchema>;
    }>,
    reply: FastifyReply
  ) => {
    const res = await this.service.searchPublic(request.query);
    return reply.status(200).send(res);
  };

  public listMine = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = getAuthenticatedUserId(request);
    const res = await this.service.listMine(userId);
    return reply.status(200).send(res);
  };

  public getDetail = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const detail = await this.service.getDetail(
      request.params.id,
      getRequester(request)
    );
    return reply.status(200).send(detail);
  };

  public createTournament = async (
    request: FastifyRequest<{
      Body: z.infer<typeof createStandaloneTournamentBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    const userId = getAuthenticatedUserId(request);
    const created = await this.service.createTournament(userId, request.body);
    return reply.status(201).send(created);
  };

  public updateTournament = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof updateStandaloneTournamentBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const updated = await this.service.updateTournament(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(updated);
  };

  public deleteTournament = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.service.deleteTournament(
      request.params.id,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public createCategory = async (
    request: FastifyRequest<{
      Params: { id: string };
      Body: z.infer<typeof createStandaloneCategoryBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const created = await this.service.createCategory(
      request.params.id,
      getRequester(request),
      request.body
    );
    return reply.status(201).send(created);
  };

  public updateCategory = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string };
      Body: z.infer<typeof updateStandaloneCategoryBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const updated = await this.service.updateCategory(
      request.params.id,
      request.params.entryId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(updated);
  };

  public deleteCategory = async (
    request: FastifyRequest<{ Params: { id: string; entryId: string } }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.service.deleteCategory(
      request.params.id,
      request.params.entryId,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public getBracket = async (
    request: FastifyRequest<{ Params: { id: string; entryId: string } }>,
    reply: FastifyReply
  ) => {
    const res = await this.service.getBracket(
      request.params.id,
      request.params.entryId,
      getRequester(request)
    );
    return reply.status(200).send(res);
  };

  public configureBracket = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string };
      Body: z.infer<typeof configureStandaloneBracketBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.configureBracket(
      request.params.id,
      request.params.entryId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(res);
  };

  public replaceParticipants = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string };
      Body: z.infer<typeof replaceStandaloneParticipantsBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.replaceParticipants(
      request.params.id,
      request.params.entryId,
      getRequester(request),
      request.body.participants
    );
    return reply.status(200).send(res);
  };

  public generateDraw = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string };
      Body: z.infer<typeof generateBracketBodySchema> | undefined;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.generateDraw(
      request.params.id,
      request.params.entryId,
      getRequester(request),
      request.body?.randomSeed,
      request.body?.onlyIfNoGamesRecorded
    );
    return reply.status(200).send(res);
  };

  public saveGroupTiebreak = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string; groupId: string };
      Body: z.infer<typeof saveGroupTiebreakBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.saveGroupTiebreak(
      request.params.id,
      request.params.entryId,
      request.params.groupId,
      getRequester(request),
      request.body.orderedParticipantIds
    );
    return reply.status(200).send(res);
  };

  public advanceToKnockout = async (
    request: FastifyRequest<{ Params: { id: string; entryId: string } }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.advanceToKnockout(
      request.params.id,
      request.params.entryId,
      getRequester(request)
    );
    return reply.status(200).send(res);
  };

  public updateParticipant = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string; participantId: string };
      Body: z.infer<typeof updateStandaloneParticipantBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.updateParticipant(
      request.params.id,
      request.params.entryId,
      request.params.participantId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(res);
  };

  public updateMatchScore = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string; matchId: string };
      Body: z.infer<typeof updateBracketMatchBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.updateMatchScore(
      request.params.id,
      request.params.entryId,
      request.params.matchId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(res);
  };

  public attachScoreboardSession = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string; matchId: string };
      Body: z.infer<typeof attachScoreboardSessionBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.attachScoreboardSession(
      request.params.id,
      request.params.entryId,
      request.params.matchId,
      getRequester(request),
      request.body.scoreboardSessionId
    );
    return reply.status(200).send(res);
  };

  public syncScoreboardMatch = async (
    request: FastifyRequest<{
      Params: { id: string; entryId: string; matchId: string };
      Body: z.infer<typeof syncScoreboardBodySchema> | undefined;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.syncScoreboardMatch(
      request.params.id,
      request.params.entryId,
      request.params.matchId,
      getRequester(request),
      Boolean(request.body?.resetDownstream)
    );
    return reply.status(200).send(res);
  };

  public completeCategory = async (
    request: FastifyRequest<{ Params: { id: string; entryId: string } }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.completeCategory(
      request.params.id,
      request.params.entryId,
      getRequester(request)
    );
    return reply.status(200).send(res);
  };

  public listProfileResults = async (
    request: FastifyRequest<{ Params: { username: string } }>,
    reply: FastifyReply
  ) => {
    const res = await this.service.listProfileResults(
      request.params.username,
      getRequester(request)
    );
    return reply.status(200).send(res);
  };

  public updateMyResultVisibility = async (
    request: FastifyRequest<{
      Params: { participantId: string };
      Body: z.infer<typeof updateMyTournamentVisibilityBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.updateMyProfileResultVisibility(
      request.params.participantId,
      getRequester(request),
      request.body.showOnProfile
    );
    return reply.status(200).send(res);
  };

  public respondToInvite = async (
    request: FastifyRequest<{
      Params: { participantId: string };
      Body: z.infer<typeof respondTournamentInviteBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const res = await this.service.respondToProfileInvite(
      request.params.participantId,
      getRequester(request),
      request.body.action
    );
    return reply.status(200).send(res);
  };
}
