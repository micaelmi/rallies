import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  attachScoreboardSessionBodySchema,
  configureBracketBodySchema,
  generateBracketBodySchema,
  replaceBracketParticipantsBodySchema,
  saveGroupTiebreakBodySchema,
  syncScoreboardBodySchema,
  updateBracketMatchBodySchema
} from "./leagues.tournaments.schemas.js";
import type { LeaguesTournamentsService } from "./leagues.tournaments.service.js";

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

export class LeaguesTournamentsController {
  public constructor(
    private readonly tournamentsService: LeaguesTournamentsService
  ) {}

  public getBracket = async (
    request: FastifyRequest<{
      Params: { slugOrId: string; tournamentId: string; categoryId: string };
    }>,
    reply: FastifyReply
  ) => {
    const result = await this.tournamentsService.getBracket(
      request.params.slugOrId,
      request.params.tournamentId,
      request.params.categoryId,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public configureBracket = async (
    request: FastifyRequest<{
      Params: { id: string; tournamentId: string; categoryId: string };
      Body: z.infer<typeof configureBracketBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.configureBracket(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(result);
  };

  public replaceParticipants = async (
    request: FastifyRequest<{
      Params: { id: string; tournamentId: string; categoryId: string };
      Body: z.infer<typeof replaceBracketParticipantsBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.replaceParticipants(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      getRequester(request),
      request.body.participants
    );
    return reply.status(200).send(result);
  };

  public generateDraw = async (
    request: FastifyRequest<{
      Params: { id: string; tournamentId: string; categoryId: string };
      Body: z.infer<typeof generateBracketBodySchema> | undefined;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.generateDraw(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      getRequester(request),
      request.body?.randomSeed,
      request.body?.onlyIfNoGamesRecorded
    );
    return reply.status(200).send(result);
  };

  public saveGroupTiebreak = async (
    request: FastifyRequest<{
      Params: {
        id: string;
        tournamentId: string;
        categoryId: string;
        groupId: string;
      };
      Body: z.infer<typeof saveGroupTiebreakBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.saveGroupTiebreak(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      request.params.groupId,
      getRequester(request),
      request.body.orderedParticipantIds
    );
    return reply.status(200).send(result);
  };

  public advanceToKnockout = async (
    request: FastifyRequest<{
      Params: { id: string; tournamentId: string; categoryId: string };
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.advanceToKnockout(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };

  public updateMatchScore = async (
    request: FastifyRequest<{
      Params: {
        id: string;
        tournamentId: string;
        categoryId: string;
        matchId: string;
      };
      Body: z.infer<typeof updateBracketMatchBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.updateMatchScore(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      request.params.matchId,
      getRequester(request),
      request.body
    );
    return reply.status(200).send(result);
  };

  public attachScoreboardSession = async (
    request: FastifyRequest<{
      Params: {
        id: string;
        tournamentId: string;
        categoryId: string;
        matchId: string;
      };
      Body: z.infer<typeof attachScoreboardSessionBodySchema>;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.attachScoreboardSession(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      request.params.matchId,
      getRequester(request),
      request.body.scoreboardSessionId
    );
    return reply.status(200).send(result);
  };

  public syncScoreboardMatch = async (
    request: FastifyRequest<{
      Params: {
        id: string;
        tournamentId: string;
        categoryId: string;
        matchId: string;
      };
      Body: z.infer<typeof syncScoreboardBodySchema> | undefined;
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.syncScoreboardMatch(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      request.params.matchId,
      getRequester(request),
      request.body?.resetDownstream ?? false
    );
    return reply.status(200).send(result);
  };

  public publishToStandings = async (
    request: FastifyRequest<{
      Params: { id: string; tournamentId: string; categoryId: string };
    }>,
    reply: FastifyReply
  ) => {
    getAuthenticatedUserId(request);
    const result = await this.tournamentsService.publishToStandings(
      request.params.id,
      request.params.tournamentId,
      request.params.categoryId,
      getRequester(request)
    );
    return reply.status(200).send(result);
  };
}
