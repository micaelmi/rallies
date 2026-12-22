import type { Prisma, PrismaClient } from "@prisma/client";
import type { CreateScoreboardSessionInput } from "../scoreboard/scoreboard.types.js";
import { UnauthorizedScoreboardActionError } from "../scoreboard/scoreboard.types.js";

const umpireSelect = {
  id: true,
  fullName: true,
  avatarUrl: true,
  profile: { select: { username: true } }
} as const;

const participantName = {
  guestDisplayName: true,
  leaguePlayer: { select: { displayName: true } },
  user: { select: { fullName: true } }
} as const;

const liveParticipant = {
  ...participantName,
  id: true, userId: true, partnerUserId: true, partnerGuestDisplayName: true,
  partnerPlayer: { select: { displayName: true } }
} as const;

export class TournamentUmpiresRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public findMatch(tournamentId: string, matchId: string) {
    return this.prisma.tournamentMatch.findFirst({
      where: { id: matchId, tournamentCategoryEntry: { tournamentId } },
      select: {
        id: true, status: true, player1Id: true, player2Id: true,
        scoringRevision: true, scoreboardSessionId: true, umpireUserId: true, umpire: { select: umpireSelect },
        tournamentCategoryEntry: {
          select: {
            tournament: {
              select: {
                createdById: true,
                managers: { select: { userId: true } },
                league: {
                  select: {
                    ownerId: true,
                    members: { where: { role: { in: ["OWNER", "ADMIN"] } }, select: { userId: true } }
                  }
                }
              }
            }
          }
        }
      }
    });
  }

  public async findAccount(username: string) {
    return this.prisma.profile.findUnique({
      where: { username }, select: { user: { select: umpireSelect } }
    });
  }

  public async listAssigned(userId: string, offset: number, tournamentId?: string) {
    const matches = await this.prisma.tournamentMatch.findMany({
      where: { umpireUserId: userId, status: { in: ["PENDING", "IN_PROGRESS"] },
        ...(tournamentId ? { tournamentCategoryEntry: { tournamentId } } : {}) },
      skip: offset, take: 51, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true, status: true, player1Id: true, player2Id: true, bestOfSets: true,
        tableNumber: true, matchTime: true, scoringRevision: true, scoreboardSessionId: true,
        player1: { select: participantName }, player2: { select: participantName },
        tournamentCategoryEntry: {
          select: { tournament: { select: { id: true, name: true } }, matchFormat: true }
        }
      }
    });
    const name = (player: (typeof matches)[number]["player1"]) =>
      player?.leaguePlayer?.displayName ?? player?.guestDisplayName ?? player?.user?.fullName ?? null;
    return {
      hasMore: matches.length > 50,
      items: matches.slice(0, 50).map((match) => ({
        tournament: match.tournamentCategoryEntry.tournament,
        matchFormat: match.tournamentCategoryEntry.matchFormat,
        revision: match.scoringRevision,
        match: {
          id: match.id, status: match.status, player1Id: match.player1Id, player2Id: match.player2Id,
          player1Name: name(match.player1), player2Name: name(match.player2), bestOfSets: match.bestOfSets,
          tableNumber: match.tableNumber, matchTime: match.matchTime, scoreboardSessionId: match.scoreboardSessionId,
          winnerId: null, setScores: []
        }
      }))
    };
  }

  public findAssignedScope(tournamentId: string, matchId: string, userId: string) {
    return this.prisma.tournamentMatch.findFirst({
      where: { id: matchId, umpireUserId: userId, tournamentCategoryEntry: { tournamentId } },
      select: {
        scoringRevision: true, scoreboardSessionId: true,
        tournamentCategoryEntry: {
          select: { id: true, categoryId: true, tournament: { select: { leagueId: true } } }
        }
      }
    });
  }

  public async prepareLiveMatch(tournamentId: string, matchId: string, userId: string) {
    const match = await this.prisma.tournamentMatch.findFirst({
      where: {
        id: matchId, umpireUserId: userId,
        status: { in: ["PENDING", "IN_PROGRESS"] },
        tournamentCategoryEntry: { tournamentId }
      },
      select: {
        scoreboardSessionId: true, scoringRevision: true, bestOfSets: true,
        tournamentCategoryEntry: { select: {
          matchFormat: true,
          tournament: { select: { createdById: true, league: { select: { ownerId: true } } } }
        } },
        player1: { select: liveParticipant }, player2: { select: liveParticipant }
      }
    });
    if (!match?.player1 || !match.player2) return null;
    const format = match.tournamentCategoryEntry.matchFormat;
    function side(player: NonNullable<typeof match>["player1"] & {}) {
      const ids = [player.userId ?? player.id];
      const names = [player.leaguePlayer?.displayName ?? player.guestDisplayName ?? player.user?.fullName ?? player.id];
      if (format === "DOUBLES") {
        ids.push(player.partnerUserId ?? `${player.id}-partner`);
        names.push(player.partnerPlayer?.displayName ?? player.partnerGuestDisplayName ?? ids[1]!);
      }
      return { ids, names };
    }
    const a = side(match.player1);
    const b = side(match.player2);
    const input: CreateScoreboardSessionInput = {
      matchFormat: format, bestOf: match.bestOfSets, isPrivate: true,
      playerAIds: a.ids, playerBIds: b.ids, playerANames: a.names, playerBNames: b.names
    };
    const tournament = match.tournamentCategoryEntry.tournament;
    return {
      input,
      ownerId: tournament.league?.ownerId ?? tournament.createdById,
      revision: match.scoringRevision,
      sessionId: match.scoreboardSessionId
    };
  }

  public async bindLiveMatch(matchId: string, userId: string, revision: number, sessionId: string) {
    const changed = await this.prisma.tournamentMatch.updateMany({
      where: {
        id: matchId, umpireUserId: userId, scoringRevision: revision, scoreboardSessionId: null,
        status: { in: ["PENDING", "IN_PROGRESS"] }
      },
      data: { scoreboardSessionId: sessionId, status: "IN_PROGRESS", scoringRevision: { increment: 1 } }
    });
    return changed.count === 1;
  }

  public async canControlLiveMatch(matchId: string, userId: string, sessionId: string) {
    return (await this.prisma.tournamentMatch.count({
      where: {
        id: matchId, umpireUserId: userId, scoreboardSessionId: sessionId,
        status: { in: ["PENDING", "IN_PROGRESS"] }
      }
    })) === 1;
  }

  public withLiveControl<T>(matchId: string, userId: string, sessionId: string, run: () => Promise<T>) {
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const matches = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "TournamentMatch"
        WHERE id = ${matchId} AND "umpireUserId" = ${userId}
          AND "scoreboardSessionId" = ${sessionId}
          AND status IN ('PENDING', 'IN_PROGRESS')
        FOR UPDATE
      `;
      if (!matches.length) throw new UnauthorizedScoreboardActionError({ sessionId, actorId: userId });
      return run();
    });
  }

  public async findLiveTournament(matchId: string, userId: string, sessionId: string) {
    return this.prisma.tournamentMatch.findFirst({
      where: { id: matchId, umpireUserId: userId, scoreboardSessionId: sessionId },
      select: { tournamentCategoryEntry: { select: { tournamentId: true } } }
    });
  }

  public async findReceipt(sessionId: string, userId: string) {
    const match = await this.prisma.tournamentMatch.findFirst({
      where: { scoreboardSessionId: sessionId, umpireUserId: userId, status: "COMPLETED" },
      select: { id: true }
    });
    if (!match) return null;
    const history = await this.prisma.scoreboardSession.findFirst({
      where: { id: sessionId, status: "FINISHED" },
      select: { matchId: true, match: { select: { games: {
        orderBy: { gameNumber: "asc" },
        select: { gameNumber: true, team1Points: true, team2Points: true }
      } } } }
    });
    return history ? {
      matchId: history.matchId, sessionId, saved: true as const,
      games: history.match.games,
      finalScoreA: history.match.games.filter((game) => game.team1Points > game.team2Points).length,
      finalScoreB: history.match.games.filter((game) => game.team2Points > game.team1Points).length
    } : null;
  }

  public async hasManualReceipt(matchId: string, userId: string, manualResultKey: string) {
    return (await this.prisma.adminAuditLog.count({
      where: {
        action: "TOURNAMENT_UMPIRE_RESULT", entityType: "TournamentMatch",
        entityId: matchId, actorUserId: userId,
        metadata: { path: ["manualResultKey"], equals: manualResultKey }
      }
    })) > 0;
  }

  public setAssignment(input: {
    matchId: string;
    previousUserId: string | null;
    umpireUserId: string | null;
    revision: number;
    actorUserId: string;
    closeLive?: boolean;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.tournamentMatch.updateMany({
        where: {
          id: input.matchId,
          scoringRevision: input.revision,
          umpireUserId: input.previousUserId,
          status: { in: ["PENDING", "IN_PROGRESS"] }
        },
        data: {
          umpireUserId: input.umpireUserId,
          ...(input.closeLive ? { scoreboardSessionId: null, status: "PENDING" } : {}),
          scoringRevision: { increment: 1 }
        }
      });
      if (!result.count) return false;
      await tx.adminAuditLog.create({
        data: {
          actorUserId: input.actorUserId,
          action: input.closeLive ? "TOURNAMENT_LIVE_SCOREBOARD_CLOSED" : "TOURNAMENT_UMPIRE_CHANGED",
          entityType: "TournamentMatch",
          entityId: input.matchId,
          metadata: {
            previousUserId: input.previousUserId,
            umpireUserId: input.umpireUserId,
            revision: input.revision + 1
          }
        }
      });
      return true;
    });
  }
}
