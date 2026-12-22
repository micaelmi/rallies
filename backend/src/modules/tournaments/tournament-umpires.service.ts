import { AppError } from "../../shared/errors/app-error.js";
import type { LeaguesTournamentsService } from "../leagues/leagues.tournaments.service.js";
import type { StandaloneTournamentsService } from "./tournaments.service.js";
import type { SaveMatchData } from "../scoreboard/scoreboard.types.js";
import type { ScoreboardService } from "../scoreboard/scoreboard.service.js";
import type { TournamentUmpiresRepository } from "./tournament-umpires.repository.js";
import {
  StandaloneTournamentResourceNotFoundError,
  TournamentValidationError,
  UnauthorizedTournamentActionError,
  type TournamentRequester
} from "./tournaments.types.js";

export class TournamentUmpiresService {
  public constructor(
    private readonly repository: TournamentUmpiresRepository,
    private readonly standalone: StandaloneTournamentsService,
    private readonly leagues: LeaguesTournamentsService
  ) {}

  public listMine(actor: TournamentRequester | undefined, offset: number, tournamentId?: string) {
    if (!actor?.userId) throw new UnauthorizedTournamentActionError();
    return this.repository.listAssigned(actor.userId, offset, tournamentId);
  }

  public async startLive(
    tournamentId: string,
    matchId: string,
    actor: TournamentRequester | undefined,
    scoreboard: Pick<ScoreboardService, "getSession" | "createSession" | "discardUnboundRoom">
  ) {
    if (!actor?.userId) throw new UnauthorizedTournamentActionError();
    const match = await this.repository.prepareLiveMatch(tournamentId, matchId, actor.userId);
    if (!match) throw new UnauthorizedTournamentActionError();
    if (match.sessionId) {
      const room = await scoreboard.getSession(match.sessionId, actor.userId).catch(() => null);
      if (room?.delegatedTournamentMatchId === matchId) return { sessionId: match.sessionId };
    } else {
      const room = await scoreboard.createSession(match.ownerId, match.input, matchId);
      let bound = false;
      try {
        bound = await this.repository.bindLiveMatch(matchId, actor.userId, match.revision, room.sessionId);
        if (bound) return { sessionId: room.sessionId };
      } finally {
        if (!bound) await scoreboard.discardUnboundRoom(room.sessionId);
      }
    }
    throw new AppError({
      code: "TOURNAMENT_MATCH_CONFLICT", messageKey: "errors.tournament.match_conflict", statusCode: 409
    });
  }

  public async submitManual(
    tournamentId: string, matchId: string, actor: TournamentRequester | undefined,
    input: { revision: number } & (
      { status: "COMPLETED"; setScores: { p1: number; p2: number }[] } |
      { status: "WALKOVER"; winnerId: string }
    )
  ) {
    return this.submitResult(tournamentId, matchId, actor, input);
  }

  public async submitLive(matchId: string, userId: string, history: SaveMatchData) {
    const bound = await this.repository.findLiveTournament(matchId, userId, history.sessionId);
    if (!bound) throw new UnauthorizedTournamentActionError();
    const { tournamentId } = bound.tournamentCategoryEntry;
    const scope = await this.repository.findAssignedScope(tournamentId, matchId, userId);
    if (!scope || scope.scoreboardSessionId !== history.sessionId) {
      throw new UnauthorizedTournamentActionError();
    }
    return this.submitResult(tournamentId, matchId, { userId }, {
      revision: scope.scoringRevision,
      status: "COMPLETED",
      setScores: history.setsData.map((game) => ({ p1: game.team1Points, p2: game.team2Points }))
    }, history);
  }

  private async submitResult(
    tournamentId: string, matchId: string, actor: TournamentRequester | undefined,
    input: { revision: number } & (
      { status: "COMPLETED"; setScores: { p1: number; p2: number }[] } |
      { status: "WALKOVER"; winnerId: string }
    ),
    history?: SaveMatchData
  ) {
    if (!actor?.userId) throw new UnauthorizedTournamentActionError();
    const scope = await this.repository.findAssignedScope(tournamentId, matchId, actor.userId);
    if (!scope) throw new UnauthorizedTournamentActionError();
    const { id, categoryId, tournament } = scope.tournamentCategoryEntry;
    const score = input.status === "COMPLETED"
      ? { status: input.status, setScores: input.setScores, resetDownstream: false }
      : { status: input.status, winnerId: input.winnerId, resetDownstream: false };
    const manualResultKey = history ? undefined : JSON.stringify([input.revision, score]);
    const delegated = {
      userId: actor.userId,
      revision: input.revision,
      ...(history ? { history } : {}),
      ...(manualResultKey ? { manualResultKey } : {})
    };
    try {
      if (tournament.leagueId && categoryId) {
        await this.leagues.updateMatchScore(tournament.leagueId, tournamentId, categoryId, matchId, actor, score, delegated);
      } else {
        await this.standalone.updateMatchScore(tournamentId, id, matchId, actor, score, delegated);
      }
    } catch (error) {
      if (!manualResultKey || !(error instanceof AppError) || error.statusCode !== 409 ||
        !await this.repository.findAssignedScope(tournamentId, matchId, actor.userId) ||
        !await this.repository.hasManualReceipt(matchId, actor.userId, manualResultKey)) throw error;
    }
    return { matchId };
  }

  private async requireManager(tournamentId: string, matchId: string, actor?: TournamentRequester) {
    const match = await this.repository.findMatch(tournamentId, matchId);
    if (!match) throw new StandaloneTournamentResourceNotFoundError("match", matchId);
    const { tournament } = match.tournamentCategoryEntry;
    const actorId = actor?.userId;
    const ownerId = tournament.league?.ownerId ?? tournament.createdById;
    if (!actorId || (
      actor?.role !== "PLATFORM_ADMIN" && actorId !== ownerId &&
      !tournament.managers.some(({ userId }) => userId === actorId) &&
      !tournament.league?.members.some(({ userId }) => userId === actorId)
    )) {
      throw new UnauthorizedTournamentActionError();
    }
    return { match, actorId };
  }

  public async getAssignment(tournamentId: string, matchId: string, actor?: TournamentRequester) {
    const { match } = await this.requireManager(tournamentId, matchId, actor);
    return {
      revision: match.scoringRevision,
      umpire: match.umpire ? {
        userId: match.umpire.id, name: match.umpire.fullName, avatarUrl: match.umpire.avatarUrl,
        username: match.umpire.profile?.username ?? null
      } : null
    };
  }

  public async updateAssignment(
    tournamentId: string, matchId: string,
    input: { revision: number; username: string | null } | { revision: number; takeover: true } |
      { revision: number; closeLive: true },
    actor?: TournamentRequester
  ) {
    const { match, actorId } = await this.requireManager(tournamentId, matchId, actor);
    const username = "username" in input ? input.username : null;
    const takeover = "takeover" in input;
    const closeLive = "closeLive" in input;
    if ((username || takeover) && (!match.player1Id || !match.player2Id)) {
      throw new TournamentValidationError("Assign both players before choosing an umpire.");
    }
    const account = username === null ? null : await this.repository.findAccount(username);
    if (username !== null && !account) {
      throw new TournamentValidationError("Choose a registered umpire by username.");
    }
    if (!await this.repository.setAssignment({
      matchId, actorUserId: actorId, previousUserId: match.umpireUserId,
      umpireUserId: closeLive ? match.umpireUserId
        : takeover && match.scoreboardSessionId ? actorId : account?.user.id ?? null,
      revision: input.revision, closeLive
    })) {
      throw new AppError({
        code: "TOURNAMENT_MATCH_CONFLICT",
        messageKey: "errors.tournament.match_conflict",
        statusCode: 409
      });
    }
    return this.getAssignment(tournamentId, matchId, actor);
  }
}
