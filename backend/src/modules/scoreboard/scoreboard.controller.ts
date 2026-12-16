import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { ScoreboardGateway } from "./scoreboard.gateway.js";
import type { ScoreboardService } from "./scoreboard.service.js";
import type {
  BroadcastUnlockInput,
  CreateScoreboardSessionInput,
  FinishAndSaveMatchInput,
  ScoreboardPointEventInput
} from "./scoreboard.types.js";

type SessionIdRequest = FastifyRequest<{
  Params: { id: string };
}>;

type CreateSessionRequest = FastifyRequest<{
  Body: CreateScoreboardSessionInput;
}>;

type RecordPointRequest = FastifyRequest<{
  Params: { id: string };
  Body: ScoreboardPointEventInput;
}>;

type BroadcastUnlockRequest = FastifyRequest<{
  Params: { id: string };
  Body: BroadcastUnlockInput;
}>;

type FinishSessionRequest = FastifyRequest<{
  Params: { id: string };
  Body: FinishAndSaveMatchInput;
}>;

type MatchHistoryRequest = FastifyRequest<{
  Querystring: { page: number; limit: number };
}>;

type ArchiveMatchRequest = FastifyRequest<{
  Params: { matchId: string };
}>;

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

export class ScoreboardController {
  public constructor(
    private readonly scoreboardService: ScoreboardService,
    private readonly gateway: ScoreboardGateway
  ) {}

  public createSession = async (
    request: CreateSessionRequest,
    reply: FastifyReply
  ) => {
    const room = await this.scoreboardService.createSession(
      getAuthenticatedUserId(request),
      request.body
    );

    return reply.status(201).send(room);
  };

  public getSession = async (
    request: SessionIdRequest,
    reply: FastifyReply
  ) => {
    const room = await this.scoreboardService.getSession(
      request.params.id,
      request.authUser?.userId
    );

    return reply.status(200).send(room);
  };

  public recordPoint = async (
    request: RecordPointRequest,
    reply: FastifyReply
  ) => {
    const result = await this.scoreboardService.handlePointScored(
      request.params.id,
      request.body.scoringSide,
      request.body.pointsDelta,
      getAuthenticatedUserId(request)
    );

    this.gateway.broadcastToRoom(request.params.id, {
      type: "point_scored",
      room: result.room
    });

    if (result.setFinished && result.completedSet) {
      this.gateway.broadcastToRoom(request.params.id, {
        type: "set_finished",
        set: result.completedSet,
        room: result.room
      });
    }

    return reply.status(200).send(result);
  };

  public unlockBroadcast = async (
    request: BroadcastUnlockRequest,
    reply: FastifyReply
  ) => {
    const room = await this.scoreboardService.unlockExtendedBroadcast(
      request.params.id,
      getAuthenticatedUserId(request),
      request.body.idempotencyKey
    );

    this.gateway.broadcastToRoom(request.params.id, {
      type: "broadcast_unlocked",
      room
    });

    return reply.status(200).send(room);
  };

  public switchSides = async (
    request: SessionIdRequest,
    reply: FastifyReply
  ) => {
    const room = await this.scoreboardService.switchSides(
      request.params.id,
      getAuthenticatedUserId(request)
    );

    this.gateway.broadcastToRoom(request.params.id, {
      type: "room_state",
      room
    });

    return reply.status(200).send(room);
  };

  public switchServer = async (
    request: SessionIdRequest,
    reply: FastifyReply
  ) => {
    const room = await this.scoreboardService.switchServer(
      request.params.id,
      getAuthenticatedUserId(request)
    );

    this.gateway.broadcastToRoom(request.params.id, {
      type: "room_state",
      room
    });

    return reply.status(200).send(room);
  };

  public finishSession = async (
    request: FinishSessionRequest,
    reply: FastifyReply
  ) => {
    const saved = await this.scoreboardService.finishAndSave(
      request.params.id,
      getAuthenticatedUserId(request),
      request.body
    );

    this.gateway.broadcastToRoom(request.params.id, {
      type: "match_finished",
      match: saved
    });
    this.gateway.closeRoom(request.params.id);

    return reply.status(200).send(saved);
  };

  public getMatchHistory = async (
    request: MatchHistoryRequest,
    reply: FastifyReply
  ) => {
    const history = await this.scoreboardService.getMatchHistory(
      getAuthenticatedUserId(request),
      request.query.page,
      request.query.limit
    );

    return reply.status(200).send(history);
  };

  public archiveMatch = async (
    request: ArchiveMatchRequest,
    reply: FastifyReply
  ) => {
    const result = await this.scoreboardService.archiveMatch(
      request.params.matchId,
      getAuthenticatedUserId(request)
    );

    return reply.status(200).send(result);
  };
}
