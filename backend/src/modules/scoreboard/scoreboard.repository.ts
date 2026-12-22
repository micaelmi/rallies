import {
  type MatchFormat as PrismaMatchFormat,
  MatchStatus as PrismaMatchStatus,
  ParticipantType as PrismaParticipantType,
  ScoreboardSessionStatus as PrismaScoreboardSessionStatus,
  type Prisma,
  type PrismaClient
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import type {
  MatchFormat,
  MatchHistoryResponse,
  SaveMatchData,
  ScoreboardRepository,
  ScoreboardSessionStatus
} from "./scoreboard.types.js";

export class PrismaScoreboardRepository implements ScoreboardRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async saveMatchHistory(data: SaveMatchData): Promise<{
    matchId: string;
    sessionId: string;
    finalScoreA: number;
    finalScoreB: number;
  }> {
    try {
      return await this.prisma.$transaction((tx) => PrismaScoreboardRepository.saveHistory(tx, data));
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public static async saveHistory(tx: Prisma.TransactionClient, data: SaveMatchData) {
        const candidateIds = Array.from(
          new Set([...data.playerAIds, ...data.playerBIds])
        );
        const existingUsers = await tx.user.findMany({
          where: { id: { in: candidateIds } },
          select: { id: true }
        });
        const existingUserIds = new Set(existingUsers.map((u) => u.id));

        const buildParticipants = (
          ids: string[],
          names: string[],
          team: number
        ) =>
          ids.map((playerId, index) => {
            const isRegisteredUser = existingUserIds.has(playerId);
            return {
              team,
              position: index + 1,
              participantType: isRegisteredUser
                ? PrismaParticipantType.USER
                : PrismaParticipantType.GUEST,
              userId: isRegisteredUser ? playerId : null,
              displayName: names[index] ?? playerId
            };
          });

        const match = await tx.match.create({
          data: {
            createdById: data.ownerId,
            format: data.matchFormat as PrismaMatchFormat,
            bestOf: data.bestOf,
            status: PrismaMatchStatus.FINISHED,
            participants: {
              create: [
                ...buildParticipants(data.playerAIds, data.playerANames, 1),
                ...buildParticipants(data.playerBIds, data.playerBNames, 2)
              ]
            },
            games: {
              create: data.setsData.map((game) => ({
                gameNumber: game.gameNumber,
                team1Points: game.team1Points,
                team2Points: game.team2Points
              }))
            },
            scoreboardSession: {
              create: {
                id: data.sessionId,
                createdById: data.ownerId,
                isPublic: !data.isPrivate,
                status: PrismaScoreboardSessionStatus.FINISHED,
                endedAt: new Date()
              }
            }
          },
          select: {
            id: true
          }
        });

        let finalScoreA = 0;
        let finalScoreB = 0;
        for (const game of data.setsData) {
          if (game.team1Points > game.team2Points) {
            finalScoreA += 1;
          } else if (game.team2Points > game.team1Points) {
            finalScoreB += 1;
          }
        }

        return {
          matchId: match.id,
          sessionId: data.sessionId,
          finalScoreA,
          finalScoreB
        };
  }

  public async updateScoreboardSessionStatus(
    sessionId: string,
    status: ScoreboardSessionStatus
  ): Promise<void> {
    try {
      await this.prisma.scoreboardSession.update({
        where: { id: sessionId },
        data: {
          status: status as PrismaScoreboardSessionStatus,
          ...(status === "FINISHED" ? { endedAt: new Date() } : {})
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async getMatchHistoryByUserId(
    userId: string,
    page: number,
    limit: number
  ): Promise<MatchHistoryResponse> {
    const where = {
      status: PrismaMatchStatus.FINISHED,
      archives: { none: { userId } },
      OR: [
        { createdById: userId },
        { participants: { some: { userId } } }
      ]
    };

    const skip = (page - 1) * limit;

    const [rows, total] = await Promise.all([
      this.prisma.match.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: limit,
        select: {
          id: true,
          format: true,
          bestOf: true,
          status: true,
          createdAt: true,
          participants: {
            orderBy: [{ team: "asc" }, { position: "asc" }],
            select: {
              id: true,
              team: true,
              position: true,
              participantType: true,
              userId: true,
              displayName: true
            }
          },
          games: {
            orderBy: [{ gameNumber: "asc" }],
            select: {
              gameNumber: true,
              team1Points: true,
              team2Points: true
            }
          }
        }
      }),
      this.prisma.match.count({ where })
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        format: row.format as MatchFormat,
        bestOf: row.bestOf,
        status: row.status,
        createdAt: row.createdAt,
        participants: row.participants.map((p) => ({
          id: p.id,
          team: p.team,
          position: p.position,
          participantType: p.participantType,
          userId: p.userId,
          displayName: p.displayName
        })),
        games: row.games
      })),
      page,
      limit,
      total
    };
  }

  public async findFinishedMatchBySessionId(sessionId: string): Promise<{
    sessionId: string;
    matchId: string;
    format: MatchFormat;
    bestOf: number;
    games: Array<{ gameNumber: number; team1Points: number; team2Points: number }>;
  } | null> {
    const session = await this.prisma.scoreboardSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        status: true,
        match: {
          select: {
            id: true,
            format: true,
            bestOf: true,
            games: {
              orderBy: { gameNumber: "asc" },
              select: {
                gameNumber: true,
                team1Points: true,
                team2Points: true
              }
            }
          }
        }
      }
    });

    if (
      !session ||
      session.status !== PrismaScoreboardSessionStatus.FINISHED ||
      !session.match
    ) {
      return null;
    }

    return {
      sessionId: session.id,
      matchId: session.match.id,
      format: session.match.format as MatchFormat,
      bestOf: session.match.bestOf,
      games: session.match.games
    };
  }

  public async archiveMatchForUser(
    matchId: string,
    userId: string
  ): Promise<"ARCHIVED" | "NOT_FOUND" | "FORBIDDEN"> {
    try {
      const match = await this.prisma.match.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          createdById: true,
          participants: {
            select: { userId: true }
          }
        }
      });

      if (!match) {
        return "NOT_FOUND";
      }

      const isAllowed =
        match.createdById === userId ||
        match.participants.some((participant) => participant.userId === userId);

      if (!isAllowed) {
        return "FORBIDDEN";
      }

      await this.prisma.matchArchive.upsert({
        where: {
          matchId_userId: {
            matchId,
            userId
          }
        },
        update: {
          archivedAt: new Date()
        },
        create: {
          matchId,
          userId
        }
      });

      return "ARCHIVED";
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async canManageTournamentMatch(
    userId: string,
    tournamentMatchId: string
  ): Promise<boolean> {
    const match = await this.prisma.tournamentMatch.findUnique({
      where: { id: tournamentMatchId },
      select: {
        umpireUserId: true,
        tournamentCategoryEntry: {
          select: {
            tournament: {
              select: {
                createdById: true,
                managers: { where: { userId }, select: { userId: true } },
                league: {
                  select: {
                    ownerId: true,
                    members: {
                      where: { userId },
                      select: { role: true }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!match || match.umpireUserId) {
      return false;
    }

    const tournament = match.tournamentCategoryEntry.tournament;
    if (tournament.managers.length > 0 || (!tournament.league && tournament.createdById === userId)) {
      return true;
    }

    const league = tournament.league;
    if (!league) {
      return false;
    }

    if (league.ownerId === userId) {
      return true;
    }

    return league.members.some(
      (member) => member.role === "OWNER" || member.role === "ADMIN"
    );
  }
}
