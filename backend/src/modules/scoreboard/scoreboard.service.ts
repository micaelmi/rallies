import { randomUUID } from "node:crypto";
import { AppError } from "../../shared/errors/app-error.js";
import type { WalletService } from "../wallet/wallet.service.js";
import type { RoomManager } from "./room.manager.js";
import {
  BROADCAST_UPGRADE_COST,
  ScoreboardRoomNotFoundError,
  UnauthorizedScoreboardActionError,
  type CompletedGameRecord,
  type CreateScoreboardSessionInput,
  type EphemeralRoomState,
  type FinishAndSaveMatchInput,
  type MatchHistoryResponse,
  type ScoreboardRepository,
  type ScoringSide
} from "./scoreboard.types.js";

const flipSide = (side: ScoringSide): ScoringSide => (side === "A" ? "B" : "A");

export const computeCurrentServer = (
  pointsA: number,
  pointsB: number,
  initialServerSide: ScoringSide
): ScoringSide => {
  const totalPoints = pointsA + pointsB;
  if (pointsA >= 10 && pointsB >= 10) {
    const deuceTurns = totalPoints - 20;
    return deuceTurns % 2 === 0 ? initialServerSide : flipSide(initialServerSide);
  }

  const serviceBlock = Math.floor(totalPoints / 2);
  return serviceBlock % 2 === 0 ? initialServerSide : flipSide(initialServerSide);
};

export const getSetWinner = (
  pointsA: number,
  pointsB: number
): ScoringSide | null => {
  if (pointsA >= 11 && pointsA - pointsB >= 2) {
    return "A";
  }
  if (pointsB >= 11 && pointsB - pointsA >= 2) {
    return "B";
  }
  return null;
};

const isGamePointFor = (
  leaderPoints: number,
  trailerPoints: number
): boolean => leaderPoints >= 10 && leaderPoints - trailerPoints >= 1;

export const computePointIndicators = (
  pointsA: number,
  pointsB: number,
  setsWonA: number,
  setsWonB: number,
  bestOf: number
): {
  isDeuce: boolean;
  gamePointSide: ScoringSide | null;
  matchPointSide: ScoringSide | null;
} => {
  const isDeuce = pointsA >= 10 && pointsB >= 10 && pointsA === pointsB;
  const setsToWin = Math.floor(bestOf / 2) + 1;

  let gamePointSide: ScoringSide | null = null;
  if (isGamePointFor(pointsA, pointsB)) {
    gamePointSide = "A";
  } else if (isGamePointFor(pointsB, pointsA)) {
    gamePointSide = "B";
  }

  let matchPointSide: ScoringSide | null = null;
  if (gamePointSide === "A" && setsWonA + 1 >= setsToWin) {
    matchPointSide = "A";
  } else if (gamePointSide === "B" && setsWonB + 1 >= setsToWin) {
    matchPointSide = "B";
  }

  return { isDeuce, gamePointSide, matchPointSide };
};

export const applyPointToRoomState = (
  room: EphemeralRoomState,
  side: ScoringSide,
  delta: 1 | -1
): {
  nextRoom: EphemeralRoomState;
  setFinished: boolean;
  completedSet: CompletedGameRecord | null;
} => {
  if (room.matchWinnerSide) {
    return { nextRoom: room, setFinished: false, completedSet: null };
  }

  const nextPointsA =
    side === "A" ? Math.max(0, room.pointsA + delta) : room.pointsA;
  const nextPointsB =
    side === "B" ? Math.max(0, room.pointsB + delta) : room.pointsB;

  const setWinner =
    delta > 0 ? getSetWinner(nextPointsA, nextPointsB) : null;

  if (setWinner) {
    const completedSet: CompletedGameRecord = {
      gameNumber: room.currentGameNumber,
      team1Points: nextPointsA,
      team2Points: nextPointsB
    };
    const nextCompletedGames = [...room.completedGames, completedSet];
    const nextSetsWonA = room.setsWonA + (setWinner === "A" ? 1 : 0);
    const nextSetsWonB = room.setsWonB + (setWinner === "B" ? 1 : 0);
    const setsToWin = Math.floor(room.bestOf / 2) + 1;

    const matchWinnerSide: ScoringSide | null =
      nextSetsWonA >= setsToWin
        ? "A"
        : nextSetsWonB >= setsToWin
          ? "B"
          : null;

    const nextInitialServer = flipSide(room.initialServerSide);
    const nextSidesSwapped = matchWinnerSide
      ? Boolean(room.sidesSwapped)
      : !room.sidesSwapped;
    const nextGameNumber = matchWinnerSide
      ? room.currentGameNumber
      : room.currentGameNumber + 1;

    const nextRoom: EphemeralRoomState = {
      ...room,
      currentGameNumber: nextGameNumber,
      pointsA: matchWinnerSide ? nextPointsA : 0,
      pointsB: matchWinnerSide ? nextPointsB : 0,
      setsWonA: nextSetsWonA,
      setsWonB: nextSetsWonB,
      completedGames: nextCompletedGames,
      initialServerSide: matchWinnerSide
        ? room.initialServerSide
        : nextInitialServer,
      currentServerSide: matchWinnerSide
        ? room.currentServerSide
        : nextInitialServer,
      sidesSwapped: nextSidesSwapped,
      isDeuce: false,
      gamePointSide: null,
      matchPointSide: null,
      matchWinnerSide,
      updatedAt: new Date().toISOString()
    };

    return { nextRoom, setFinished: true, completedSet };
  }

  const indicators = computePointIndicators(
    nextPointsA,
    nextPointsB,
    room.setsWonA,
    room.setsWonB,
    room.bestOf
  );

  const nextRoom: EphemeralRoomState = {
    ...room,
    pointsA: nextPointsA,
    pointsB: nextPointsB,
    currentServerSide: computeCurrentServer(
      nextPointsA,
      nextPointsB,
      room.initialServerSide
    ),
    ...indicators,
    updatedAt: new Date().toISOString()
  };

  return { nextRoom, setFinished: false, completedSet: null };
};

export const isAuthorizedRoomActor = (
  room: EphemeralRoomState,
  userId: string
): boolean =>
  room.ownerId === userId ||
  room.playerAIds.includes(userId) ||
  room.playerBIds.includes(userId);

export type DelegatedScoreboardAccess = {
  canControlLiveMatch(matchId: string, userId: string, sessionId: string): Promise<boolean>;
  withLiveControl<T>(matchId: string, userId: string, sessionId: string, run: () => Promise<T>): Promise<T>;
  submitLive(matchId: string, userId: string, history: import("./scoreboard.types.js").SaveMatchData): Promise<unknown>;
  findReceipt(sessionId: string, userId: string): Promise<{
    matchId: string;
    sessionId: string;
    saved: true;
    finalScoreA: number;
    finalScoreB: number;
    games: CompletedGameRecord[];
  } | null>;
};

export class ScoreboardService {
  private readonly sessionLocks = new Map<string, Promise<void>>();

  public constructor(
    private readonly roomManager: RoomManager,
    private readonly scoreboardRepository: ScoreboardRepository,
    private readonly walletService: WalletService,
    private readonly delegatedAccess?: DelegatedScoreboardAccess
  ) {}

  private async withSessionLock<T>(
    sessionId: string,
    operation: () => Promise<T>
  ): Promise<T> {
    const previous = this.sessionLocks.get(sessionId) ?? Promise.resolve();
    const run = previous.then(operation);
    const tail = run.then(
      () => undefined,
      () => undefined
    );
    this.sessionLocks.set(sessionId, tail);
    try {
      return await run;
    } finally {
      if (this.sessionLocks.get(sessionId) === tail) {
        this.sessionLocks.delete(sessionId);
      }
    }
  }

  public async createSession(
    ownerId: string,
    input: CreateScoreboardSessionInput,
    delegatedTournamentMatchId?: string
  ): Promise<EphemeralRoomState> {
    const sessionId = randomUUID();
    const isPublic = !input.isPrivate;

    if (isPublic) {
      if (input.tournamentMatchId) {
        const canManage = this.scoreboardRepository.canManageTournamentMatch
          ? await this.scoreboardRepository.canManageTournamentMatch(
              ownerId,
              input.tournamentMatchId
            )
          : false;
        if (!canManage) {
          throw new UnauthorizedScoreboardActionError({
            tournamentMatchId: input.tournamentMatchId,
            actorUserId: ownerId
          });
        }
      } else {
        await this.walletService.consumeCredits(
          ownerId,
          BROADCAST_UPGRADE_COST,
          "BROADCAST_UNLOCK",
          input.idempotencyKey ?? sessionId,
          `Unlock public broadcast for scoreboard ${sessionId}`
        );
      }
    }

    const initialRoom: EphemeralRoomState = {
      sessionId,
      delegatedTournamentMatchId,
      ownerId,
      matchFormat: input.matchFormat,
      bestOf: input.bestOf,
      isPrivate: input.isPrivate,
      broadcastUnlocked: isPublic,
      status: "LIVE",
      playerAIds: input.playerAIds,
      playerBIds: input.playerBIds,
      playerANames: input.playerANames ?? input.playerAIds,
      playerBNames: input.playerBNames ?? input.playerBIds,
      currentGameNumber: 1,
      pointsA: 0,
      pointsB: 0,
      setsWonA: 0,
      setsWonB: 0,
      completedGames: [],
      initialServerSide: "A",
      currentServerSide: "A",
      sidesSwapped: false,
      isDeuce: false,
      gamePointSide: null,
      matchPointSide: null,
      matchWinnerSide: null,
      updatedAt: new Date().toISOString()
    };

    const created = await this.roomManager.createRoom(sessionId, initialRoom);
    return {
      ...created,
      canControl: true
    };
  }

  public async getSession(
    sessionId: string,
    requesterUserId?: string
  ): Promise<EphemeralRoomState> {
    const room = await this.roomManager.getRoomState(sessionId);

    if (!room) {
      throw new ScoreboardRoomNotFoundError(sessionId);
    }

    const canControl = requesterUserId
      ? room.delegatedTournamentMatchId
        ? await this.delegatedAccess?.canControlLiveMatch(room.delegatedTournamentMatchId, requesterUserId, sessionId) === true
        : isAuthorizedRoomActor(room, requesterUserId)
      : false;

    if (room.isPrivate && !canControl) {
      throw new UnauthorizedScoreboardActionError({ sessionId });
    }

    return {
      ...room,
      canControl
    };
  }

  public discardUnboundRoom(sessionId: string) {
    return this.roomManager.deleteRoom(sessionId);
  }

  private async mutateRoom<T>(
    sessionId: string, actorId: string, mutate: (room: EphemeralRoomState) => Promise<T>
  ) {
    return this.withSessionLock(sessionId, async () => {
      const room = await this.roomManager.getRoomState(sessionId);
      if (!room) throw new ScoreboardRoomNotFoundError(sessionId);
      if (room.delegatedTournamentMatchId && this.delegatedAccess) {
        return this.delegatedAccess.withLiveControl(room.delegatedTournamentMatchId, actorId, sessionId, async () => {
          const latest = await this.roomManager.getRoomState(sessionId);
          if (!latest) throw new ScoreboardRoomNotFoundError(sessionId);
          return mutate(latest);
        });
      }
      if (room.delegatedTournamentMatchId || !isAuthorizedRoomActor(room, actorId)) {
        throw new UnauthorizedScoreboardActionError({ sessionId, actorId });
      }
      return mutate(room);
    });
  }

  public async handlePointScored(
    sessionId: string,
    side: ScoringSide,
    delta: 1 | -1,
    actorId: string
  ): Promise<{
    room: EphemeralRoomState;
    setFinished: boolean;
    completedSet: CompletedGameRecord | null;
  }> {
    return this.mutateRoom(sessionId, actorId, async (room) => {
      const { nextRoom, setFinished, completedSet } = applyPointToRoomState(
        room,
        side,
        delta
      );

      const savedRoom = await this.roomManager.saveRoomState(sessionId, nextRoom);
      return {
        room: savedRoom,
        setFinished,
        completedSet
      };
    });
  }

  public async switchSides(
    sessionId: string,
    actorId: string
  ): Promise<EphemeralRoomState> {
    return this.mutateRoom(sessionId, actorId, async (room) => {
      if (room.status === "FINISHED" || room.matchWinnerSide !== null) {
        return room;
      }

      const updatedRoom: EphemeralRoomState = {
        ...room,
        sidesSwapped: !room.sidesSwapped,
        updatedAt: new Date().toISOString()
      };

      return this.roomManager.saveRoomState(sessionId, updatedRoom);
    });
  }

  public async switchServer(
    sessionId: string,
    actorId: string
  ): Promise<EphemeralRoomState> {
    return this.mutateRoom(sessionId, actorId, async (room) => {
      if (room.status === "FINISHED" || room.matchWinnerSide !== null) {
        return room;
      }

      const nextInitialServer = flipSide(room.initialServerSide);
      const nextCurrentServer = computeCurrentServer(
        room.pointsA,
        room.pointsB,
        nextInitialServer
      );

      const updatedRoom: EphemeralRoomState = {
        ...room,
        initialServerSide: nextInitialServer,
        currentServerSide: nextCurrentServer,
        updatedAt: new Date().toISOString()
      };

      return this.roomManager.saveRoomState(sessionId, updatedRoom);
    });
  }

  public async unlockExtendedBroadcast(
    sessionId: string,
    ownerId: string,
    idempotencyKey: string
  ): Promise<EphemeralRoomState> {
    return this.withSessionLock(sessionId, async () => {
      const room = await this.roomManager.getRoomState(sessionId);

      if (!room) {
        throw new ScoreboardRoomNotFoundError(sessionId);
      }

      if (room.delegatedTournamentMatchId || room.ownerId !== ownerId) {
        throw new UnauthorizedScoreboardActionError({ sessionId, ownerId });
      }

      if (!room.broadcastUnlocked) {
        await this.walletService.consumeCredits(
          ownerId,
          BROADCAST_UPGRADE_COST,
          "BROADCAST_UNLOCK",
          idempotencyKey,
          `Unlock public broadcast for scoreboard ${sessionId}`
        );
      }

      const updatedRoom: EphemeralRoomState = {
        ...room,
        isPrivate: false,
        broadcastUnlocked: true,
        updatedAt: new Date().toISOString()
      };

      return this.roomManager.saveRoomState(sessionId, updatedRoom);
    });
  }

  public async finishAndSave(
    sessionId: string,
    ownerId: string,
    overrideInput?: FinishAndSaveMatchInput
  ) {
    return this.withSessionLock(sessionId, async () => {
      const room = await this.roomManager.getRoomState(sessionId);

      if (!room) {
        const receipt = await this.delegatedAccess?.findReceipt(sessionId, ownerId);
        if (receipt) return receipt;
        throw new ScoreboardRoomNotFoundError(sessionId);
      }

      if (room.delegatedTournamentMatchId) {
        if (!this.delegatedAccess || !room.matchWinnerSide || overrideInput?.setsData?.length) {
          throw new UnauthorizedScoreboardActionError({ sessionId, ownerId });
        }
        const previous = await this.delegatedAccess.findReceipt(sessionId, ownerId);
        if (previous) return previous;
        try {
          await this.delegatedAccess.submitLive(room.delegatedTournamentMatchId, ownerId, {
            sessionId, ownerId: room.ownerId, matchFormat: room.matchFormat,
            bestOf: room.bestOf, isPrivate: room.isPrivate,
            playerAIds: room.playerAIds, playerBIds: room.playerBIds,
            playerANames: room.playerANames, playerBNames: room.playerBNames,
            setsData: room.completedGames
          });
        } catch (error) {
          const committed = await this.delegatedAccess.findReceipt(sessionId, ownerId);
          if (!committed) throw error;
          return committed;
        }
        const receipt = await this.delegatedAccess.findReceipt(sessionId, ownerId);
        if (!receipt) throw new ScoreboardRoomNotFoundError(sessionId);
        await this.roomManager.deleteRoom(sessionId);
        return receipt;
      }

      if (room.ownerId !== ownerId) {
        throw new UnauthorizedScoreboardActionError({ sessionId, ownerId });
      }

      const games: CompletedGameRecord[] =
        overrideInput?.setsData && overrideInput.setsData.length > 0
          ? overrideInput.setsData
          : room.completedGames;

      let finalScoreA = 0;
      let finalScoreB = 0;
      for (const game of games) {
        if (game.team1Points > game.team2Points) {
          finalScoreA += 1;
        } else if (game.team2Points > game.team1Points) {
          finalScoreB += 1;
        }
      }

      // Skip durable persistence when no set has been decided (0-0 sets).
      if (games.length === 0 || (finalScoreA === 0 && finalScoreB === 0)) {
        await this.roomManager.deleteRoom(sessionId);

        return {
          matchId: null,
          sessionId,
          saved: false,
          finalScoreA: 0,
          finalScoreB: 0,
          games: []
        };
      }

      const saved = await this.scoreboardRepository.saveMatchHistory({
        sessionId,
        ownerId: room.ownerId,
        matchFormat: room.matchFormat,
        bestOf: room.bestOf,
        isPrivate: room.isPrivate,
        playerAIds: room.playerAIds,
        playerBIds: room.playerBIds,
        playerANames: room.playerANames,
        playerBNames: room.playerBNames,
        setsData: games
      });

      await this.roomManager.deleteRoom(sessionId);

      return {
        ...saved,
        saved: true,
        games
      };
    });
  }

  public async getMatchHistory(
    userId: string,
    page: number,
    limit: number
  ): Promise<MatchHistoryResponse> {
    return this.scoreboardRepository.getMatchHistoryByUserId(
      userId,
      page,
      limit
    );
  }

  public async archiveMatch(
    matchId: string,
    userId: string
  ): Promise<{ matchId: string; archived: true }> {
    const result = await this.scoreboardRepository.archiveMatchForUser(
      matchId,
      userId
    );

    if (result === "NOT_FOUND") {
      throw new AppError({
        code: "MATCH_NOT_FOUND",
        messageKey: "errors.scoreboard.match_not_found",
        statusCode: 404,
        details: { matchId }
      });
    }

    if (result === "FORBIDDEN") {
      throw new UnauthorizedScoreboardActionError({ matchId, userId });
    }

    return {
      matchId,
      archived: true
    };
  }
}
