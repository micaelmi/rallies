import type { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  broadcastUnlockBodySchema,
  completedGameSchema,
  createScoreboardSessionSchema,
  finishAndSaveMatchSchema,
  matchHistoryResponseSchema,
  roomStateResponseSchema,
  scoreboardPointEventSchema
} from "./scoreboard.schemas.js";

export const MATCH_FORMATS = ["SINGLES", "DOUBLES"] as const;
export type MatchFormat = (typeof MATCH_FORMATS)[number];

export const SCORING_SIDES = ["A", "B"] as const;
export type ScoringSide = (typeof SCORING_SIDES)[number];

export const SCOREBOARD_SESSION_STATUSES = [
  "LIVE",
  "PAUSED",
  "FINISHED"
] as const;
export type ScoreboardSessionStatus =
  (typeof SCOREBOARD_SESSION_STATUSES)[number];

export const BROADCAST_UPGRADE_COST = 20;
export const ROOM_TTL_SECONDS = 24 * 60 * 60;
export const FREE_PUBLIC_SPECTATOR_LIMIT = 5;
export const MAX_SPECTATORS_PER_MATCH = 100;
export const MAX_CONTROLLERS_PER_MATCH = 6;
export const MAX_WS_CONNECTIONS_PER_IP = 10;
export const MAX_TOTAL_WS_CONNECTIONS = 1000;
export const WS_MAX_PAYLOAD_BYTES = 4096;
export const WS_RATE_LIMIT_MAX_MESSAGES = 20;
export const WS_RATE_LIMIT_WINDOW_MS = 10_000;
export const WS_HEARTBEAT_INTERVAL_MS = 30_000;

export class ScoreboardRoomNotFoundError extends AppError {
  public constructor(sessionId: string) {
    super({
      code: "SCOREBOARD_ROOM_NOT_FOUND",
      messageKey: "errors.scoreboard.room_not_found",
      statusCode: 404,
      details: { sessionId }
    });
    this.name = "ScoreboardRoomNotFoundError";
  }
}

export class UnauthorizedScoreboardActionError extends AppError {
  public constructor(details?: Record<string, unknown>) {
    super({
      code: "UNAUTHORIZED_SCOREBOARD_ACTION",
      messageKey: "errors.scoreboard.unauthorized_action",
      statusCode: 403,
      ...(details ? { details } : {})
    });
    this.name = "UnauthorizedScoreboardActionError";
  }
}

export type CreateScoreboardSessionInput = z.infer<
  typeof createScoreboardSessionSchema
>;
export type ScoreboardPointEventInput = z.infer<
  typeof scoreboardPointEventSchema
>;
export type BroadcastUnlockInput = z.infer<typeof broadcastUnlockBodySchema>;
export type FinishAndSaveMatchInput = z.infer<typeof finishAndSaveMatchSchema>;
export type CompletedGameRecord = z.infer<typeof completedGameSchema>;
export type EphemeralRoomState = z.infer<typeof roomStateResponseSchema> & {
  delegatedTournamentMatchId?: string | undefined;
};
export type MatchHistoryResponse = z.infer<typeof matchHistoryResponseSchema>;

export type SaveMatchData = {
  sessionId: string;
  ownerId: string;
  matchFormat: MatchFormat;
  bestOf: number;
  isPrivate: boolean;
  playerAIds: string[];
  playerBIds: string[];
  playerANames: string[];
  playerBNames: string[];
  setsData: CompletedGameRecord[];
};

export interface ScoreboardRepository {
  saveMatchHistory(data: SaveMatchData): Promise<{
    matchId: string;
    sessionId: string;
    finalScoreA: number;
    finalScoreB: number;
  }>;
  updateScoreboardSessionStatus(
    sessionId: string,
    status: ScoreboardSessionStatus
  ): Promise<void>;
  getMatchHistoryByUserId(
    userId: string,
    page: number,
    limit: number
  ): Promise<MatchHistoryResponse>;
  findFinishedMatchBySessionId(sessionId: string): Promise<{
    sessionId: string;
    matchId: string;
    format: MatchFormat;
    bestOf: number;
    games: CompletedGameRecord[];
  } | null>;
  archiveMatchForUser(
    matchId: string,
    userId: string
  ): Promise<"ARCHIVED" | "NOT_FOUND" | "FORBIDDEN">;
  canManageTournamentMatch(
    userId: string,
    tournamentMatchId: string
  ): Promise<boolean>;
}
