import { AppError } from "../../shared/errors/app-error.js";
import { claimDelegatedResult } from "./leagues.match-result.repository.js";
import {
  TournamentCategoryEntryStatus as PrismaTournamentCategoryEntryStatus,
  TournamentEngineStatus as PrismaTournamentEngineStatus,
  type TournamentFormat as PrismaTournamentFormat,
  TournamentMatchStageType as PrismaTournamentMatchStageType,
  TournamentMatchStatus as PrismaTournamentMatchStatus,
  type TournamentSeedingMode as PrismaTournamentSeedingMode,
  TournamentStatus as PrismaTournamentStatus,
  type Prisma,
  type PrismaClient
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import { parseStageSetRules } from "./leagues.tournament-engine.js";
import type {
  GroupDraftCreateSpec,
  MatchDraftCreateSpec,
  SetScoreItem,
  StageSetRules,
  TournamentBracketEntryRecord,
  TournamentEngineRepository,
  TournamentEngineStatus,
  TournamentFormat,
  TournamentMatchStageType,
  TournamentMatchStatus,
  TournamentMatchView,
  TournamentParticipantView,
  TournamentSeedingMode,
  UpdateMatchScorePersistenceInput
} from "./leagues.tournaments.types.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  type PointSchemeRules,
  type SaveStageResultPersistenceRow
} from "./leagues.types.js";

const parseRules = (raw: Prisma.JsonValue): PointSchemeRules => {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    const rawPlacements =
      typeof rec.placements === "object" &&
      rec.placements !== null &&
      !Array.isArray(rec.placements)
        ? (rec.placements as Record<string, unknown>)
        : {};
    const placements: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawPlacements)) {
      if (typeof v === "number" && Number.isFinite(v)) {
        placements[k] = Math.max(0, Math.trunc(v));
      }
    }
    const participation =
      typeof rec.participation === "number" && Number.isFinite(rec.participation)
        ? Math.max(0, Math.trunc(rec.participation))
        : DEFAULT_POINT_SCHEME_RULES.participation;
    return { placements, participation };
  }
  return DEFAULT_POINT_SCHEME_RULES;
};

const parseSetScores = (raw: Prisma.JsonValue | null): SetScoreItem[] => {
  if (!Array.isArray(raw)) return [];
  const items: SetScoreItem[] = [];
  for (const row of raw) {
    if (
      typeof row === "object" &&
      row !== null &&
      !Array.isArray(row) &&
      typeof (row as { p1?: unknown }).p1 === "number" &&
      typeof (row as { p2?: unknown }).p2 === "number"
    ) {
      items.push({
        p1: Math.max(0, Math.trunc((row as { p1: number }).p1)),
        p2: Math.max(0, Math.trunc((row as { p2: number }).p2))
      });
    }
  }
  return items;
};

const formatDisplayPair = (
  p: {
    leaguePlayer: { displayName: string; clubName: string | null } | null;
    partnerPlayer: { displayName: string; clubName: string | null } | null;
  } | null
): { name: string | null; club: string | null } => {
  if (!p) return { name: null, club: null };
  const primaryName = p.leaguePlayer?.displayName ?? "Unknown";
  const name = p.partnerPlayer
    ? `${primaryName} / ${p.partnerPlayer.displayName}`
    : primaryName;
  const club =
    p.leaguePlayer?.clubName ?? p.partnerPlayer?.clubName ?? null;
  return { name, club };
};

const entrySelect = {
  id: true,
  tournamentId: true,
  categoryId: true,
  pointSchemeSnapshot: true,
  format: true,
  seedingMode: true,
  hasThirdPlaceMatch: true,
  playersPerGroup: true,
  advancingPerGroup: true,
  stageSetRules: true,
  engineStatus: true,
  publishedAt: true,
  tournament: {
    select: {
      leagueId: true
    }
  },
  groups: {
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      tournamentCategoryEntryId: true,
      name: true,
      displayOrder: true
    }
  },
  participants: {
    orderBy: [
      { seedNumber: "asc" },
      { createdAt: "asc" }
    ],
    select: {
      id: true,
      tournamentCategoryEntryId: true,
      leaguePlayerId: true,
      partnerPlayerId: true,
      seedNumber: true,
      groupId: true,
      manualTiebreakOrder: true,
      finalPlacement: true,
      leaguePlayer: {
        select: {
          displayName: true,
          clubName: true
        }
      },
      partnerPlayer: {
        select: {
          displayName: true,
          clubName: true
        }
      }
    }
  },
  matches: {
    orderBy: [
      { stageType: "asc" },
      { roundNumber: "asc" },
      { matchOrder: "asc" }
    ],
    select: {
      id: true,
      tournamentCategoryEntryId: true,
      stageType: true,
      roundNumber: true,
      matchOrder: true,
      groupId: true,
      player1Id: true,
      player2Id: true,
      winnerId: true,
      bestOfSets: true,
      player1SetsWon: true,
      player2SetsWon: true,
      setScores: true,
      tableNumber: true,
      matchTime: true,
      status: true,
      nextMatchId: true,
      nextMatchSlot: true,
      loserNextMatchId: true,
      loserNextMatchSlot: true,
      scoreboardSessionId: true,
      player1: {
        select: {
          leaguePlayer: { select: { displayName: true, clubName: true } },
          partnerPlayer: { select: { displayName: true, clubName: true } }
        }
      },
      player2: {
        select: {
          leaguePlayer: { select: { displayName: true, clubName: true } },
          partnerPlayer: { select: { displayName: true, clubName: true } }
        }
      }
    }
  }
} satisfies Prisma.TournamentCategoryEntrySelect;

const toBracketEntryRecord = (
  raw: Prisma.TournamentCategoryEntryGetPayload<{ select: typeof entrySelect }>
): TournamentBracketEntryRecord => {
  const participants: TournamentParticipantView[] = raw.participants.map(
    (p) => ({
      id: p.id,
      tournamentCategoryEntryId: p.tournamentCategoryEntryId,
      leaguePlayerId: p.leaguePlayerId ?? "",
      displayName: p.leaguePlayer?.displayName ?? "Unknown",
      clubName: p.leaguePlayer?.clubName ?? null,
      partnerPlayerId: p.partnerPlayerId,
      partnerDisplayName: p.partnerPlayer?.displayName ?? null,
      partnerClubName: p.partnerPlayer?.clubName ?? null,
      seedNumber: p.seedNumber,
      groupId: p.groupId,
      manualTiebreakOrder: p.manualTiebreakOrder,
      finalPlacement: p.finalPlacement
    })
  );

  const matches: TournamentMatchView[] = raw.matches.map((m) => {
    const p1 = formatDisplayPair(m.player1);
    const p2 = formatDisplayPair(m.player2);
    return {
      id: m.id,
      tournamentCategoryEntryId: m.tournamentCategoryEntryId,
      stageType: m.stageType as TournamentMatchStageType,
      roundNumber: m.roundNumber,
      matchOrder: m.matchOrder,
      groupId: m.groupId,
      player1Id: m.player1Id,
      player2Id: m.player2Id,
      winnerId: m.winnerId,
      player1Name: p1.name,
      player2Name: p2.name,
      player1ClubName: p1.club,
      player2ClubName: p2.club,
      bestOfSets: m.bestOfSets,
      player1SetsWon: m.player1SetsWon,
      player2SetsWon: m.player2SetsWon,
      setScores: parseSetScores(m.setScores),
      tableNumber: m.tableNumber ?? null,
      matchTime: m.matchTime ?? null,
      status: m.status as TournamentMatchStatus,
      nextMatchId: m.nextMatchId,
      nextMatchSlot: m.nextMatchSlot,
      loserNextMatchId: m.loserNextMatchId,
      loserNextMatchSlot: m.loserNextMatchSlot,
      scoreboardSessionId: m.scoreboardSessionId
    };
  });

  return {
    entryId: raw.id,
    tournamentId: raw.tournamentId,
    categoryId: raw.categoryId ?? "",
    leagueId: raw.tournament.leagueId ?? "",
    pointSchemeSnapshot: parseRules(raw.pointSchemeSnapshot),
    format: (raw.format as TournamentFormat | null) ?? null,
    seedingMode: raw.seedingMode as TournamentSeedingMode,
    hasThirdPlaceMatch: raw.hasThirdPlaceMatch,
    playersPerGroup: raw.playersPerGroup,
    advancingPerGroup: raw.advancingPerGroup,
    stageSetRules: parseStageSetRules(raw.stageSetRules),
    engineStatus: raw.engineStatus as TournamentEngineStatus,
    publishedAt: raw.publishedAt,
    participants,
    groups: raw.groups,
    matches
  };
};

const sortMatchesForFkInsertion = (
  matches: MatchDraftCreateSpec[]
): MatchDraftCreateSpec[] => {
  const rankOrder = (m: MatchDraftCreateSpec): number => {
    if (m.stageType === "GROUP") return 0;
    if (m.stageType === "THIRD_PLACE") return 1;
    // KNOCKOUT: insert higher round numbers (Final -> SF -> QF -> R1) first
    return 1000 - m.roundNumber;
  };
  return matches.slice().sort((a, b) => rankOrder(a) - rankOrder(b));
};

export class PrismaLeaguesTournamentsRepository
  implements TournamentEngineRepository
{
  public constructor(private readonly prisma: PrismaClient) {}

  public async ensureAndGetEntry(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    defaultRules: PointSchemeRules
  ): Promise<TournamentBracketEntryRecord> {
    try {
      const existing = await this.prisma.tournamentCategoryEntry.findFirst({
        where: {
          tournamentId,
          categoryId,
          tournament: { leagueId }
        },
        select: entrySelect
      });
      if (existing) {
        return toBracketEntryRecord(existing);
      }

      const created = await this.prisma.tournamentCategoryEntry.create({
        data: {
          tournamentId,
          categoryId,
          status: PrismaTournamentCategoryEntryStatus.ACTIVE,
          pointSchemeSnapshot: defaultRules as unknown as Prisma.InputJsonValue
        },
        select: entrySelect
      });

      return toBracketEntryRecord(created);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async getEntryOrNull(
    leagueId: string,
    tournamentId: string,
    categoryId: string
  ): Promise<TournamentBracketEntryRecord | null> {
    const entry = await this.prisma.tournamentCategoryEntry.findFirst({
      where: {
        tournamentId,
        categoryId,
        tournament: { leagueId }
      },
      select: entrySelect
    });

    return entry ? toBracketEntryRecord(entry) : null;
  }

  public async saveConfig(
    entryId: string,
    input: {
      format: TournamentFormat;
      seedingMode: TournamentSeedingMode;
      hasThirdPlaceMatch: boolean;
      playersPerGroup: number | null;
      advancingPerGroup: number | null;
      stageSetRules: StageSetRules;
      pointSchemeSnapshot: PointSchemeRules;
    }
  ): Promise<void> {
    try {
      await this.prisma.tournamentCategoryEntry.update({
        where: { id: entryId },
        data: {
          format: input.format as PrismaTournamentFormat,
          seedingMode: input.seedingMode as PrismaTournamentSeedingMode,
          hasThirdPlaceMatch: input.hasThirdPlaceMatch,
          playersPerGroup: input.playersPerGroup,
          advancingPerGroup: input.advancingPerGroup,
          stageSetRules: input.stageSetRules as unknown as Prisma.InputJsonValue,
          pointSchemeSnapshot:
            input.pointSchemeSnapshot as unknown as Prisma.InputJsonValue
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async replaceParticipants(
    entryId: string,
    participants: Array<{
      leaguePlayerId: string;
      partnerPlayerId?: string | null | undefined;
      seedNumber?: number | null | undefined;
    }>
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.tournamentMatch.deleteMany({
          where: { tournamentCategoryEntryId: entryId }
        });
        await tx.tournamentParticipant.deleteMany({
          where: { tournamentCategoryEntryId: entryId }
        });
        await tx.tournamentGroup.deleteMany({
          where: { tournamentCategoryEntryId: entryId }
        });

        if (participants.length > 0) {
          await tx.tournamentParticipant.createMany({
            data: participants.map((p) => ({
              tournamentCategoryEntryId: entryId,
              leaguePlayerId: p.leaguePlayerId,
              partnerPlayerId: p.partnerPlayerId ?? null,
              seedNumber: p.seedNumber ?? null
            }))
          });
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: entryId },
          data: {
            engineStatus: PrismaTournamentEngineStatus.SETUP,
            publishedAt: null
          }
        });
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async saveGeneratedDraw(params: {
    entryId: string;
    engineStatus: TournamentEngineStatus;
    groups: GroupDraftCreateSpec[];
    matches: MatchDraftCreateSpec[];
  }): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.tournamentMatch.deleteMany({
          where: { tournamentCategoryEntryId: params.entryId }
        });
        await tx.tournamentParticipant.updateMany({
          where: { tournamentCategoryEntryId: params.entryId },
          data: {
            groupId: null,
            manualTiebreakOrder: null,
            finalPlacement: null
          }
        });
        await tx.tournamentGroup.deleteMany({
          where: { tournamentCategoryEntryId: params.entryId }
        });

        const groupIdMap = new Map<string, string>();
        for (const grp of params.groups) {
          const createdGroup = await tx.tournamentGroup.create({
            data: {
              tournamentCategoryEntryId: params.entryId,
              name: grp.name,
              displayOrder: grp.displayOrder
            },
            select: { id: true }
          });
          groupIdMap.set(grp.tempId, createdGroup.id);

          if (grp.participantIds.length > 0) {
            await tx.tournamentParticipant.updateMany({
              where: {
                id: { in: grp.participantIds },
                tournamentCategoryEntryId: params.entryId
              },
              data: { groupId: createdGroup.id }
            });
          }
        }

        const matchIdMap = new Map<string, string>();
        const orderedMatches = sortMatchesForFkInsertion(params.matches);
        for (const m of orderedMatches) {
          const created = await tx.tournamentMatch.create({
            data: {
              tournamentCategoryEntryId: params.entryId,
              stageType: m.stageType as PrismaTournamentMatchStageType,
              roundNumber: m.roundNumber,
              matchOrder: m.matchOrder,
              groupId: m.groupTempId ? (groupIdMap.get(m.groupTempId) ?? null) : null,
              player1Id: m.player1ParticipantId,
              player2Id: m.player2ParticipantId,
              winnerId: m.winnerParticipantId,
              bestOfSets: m.bestOfSets,
              player1SetsWon: 0,
              player2SetsWon: 0,
              setScores: [] as unknown as Prisma.InputJsonValue,
              status: m.status as PrismaTournamentMatchStatus,
              nextMatchId: m.nextMatchTempId
                ? (matchIdMap.get(m.nextMatchTempId) ?? null)
                : null,
              nextMatchSlot: m.nextMatchSlot,
              loserNextMatchId: m.loserNextMatchTempId
                ? (matchIdMap.get(m.loserNextMatchTempId) ?? null)
                : null,
              loserNextMatchSlot: m.loserNextMatchSlot
            },
            select: { id: true }
          });
          matchIdMap.set(m.tempId, created.id);
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: params.entryId },
          data: {
            engineStatus: params.engineStatus as PrismaTournamentEngineStatus,
            publishedAt: null
          }
        });
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async saveKnockoutStageMatches(params: {
    entryId: string;
    engineStatus: TournamentEngineStatus;
    matches: MatchDraftCreateSpec[];
  }): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.tournamentMatch.deleteMany({
          where: {
            tournamentCategoryEntryId: params.entryId,
            stageType: {
              in: [
                PrismaTournamentMatchStageType.KNOCKOUT,
                PrismaTournamentMatchStageType.THIRD_PLACE
              ]
            }
          }
        });

        const matchIdMap = new Map<string, string>();
        const orderedMatches = sortMatchesForFkInsertion(params.matches);
        for (const m of orderedMatches) {
          const created = await tx.tournamentMatch.create({
            data: {
              tournamentCategoryEntryId: params.entryId,
              stageType: m.stageType as PrismaTournamentMatchStageType,
              roundNumber: m.roundNumber,
              matchOrder: m.matchOrder,
              groupId: null,
              player1Id: m.player1ParticipantId,
              player2Id: m.player2ParticipantId,
              winnerId: m.winnerParticipantId,
              bestOfSets: m.bestOfSets,
              player1SetsWon: 0,
              player2SetsWon: 0,
              setScores: [] as unknown as Prisma.InputJsonValue,
              status: m.status as PrismaTournamentMatchStatus,
              nextMatchId: m.nextMatchTempId
                ? (matchIdMap.get(m.nextMatchTempId) ?? null)
                : null,
              nextMatchSlot: m.nextMatchSlot,
              loserNextMatchId: m.loserNextMatchTempId
                ? (matchIdMap.get(m.loserNextMatchTempId) ?? null)
                : null,
              loserNextMatchSlot: m.loserNextMatchSlot
            },
            select: { id: true }
          });
          matchIdMap.set(m.tempId, created.id);
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: params.entryId },
          data: {
            engineStatus: params.engineStatus as PrismaTournamentEngineStatus,
            publishedAt: null
          }
        });
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async updateGroupTiebreaks(
    entryId: string,
    groupId: string,
    orderedParticipantIds: string[]
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        for (let idx = 0; idx < orderedParticipantIds.length; idx += 1) {
          await tx.tournamentParticipant.updateMany({
            where: {
              id: orderedParticipantIds[idx]!,
              tournamentCategoryEntryId: entryId,
              groupId
            },
            data: {
              manualTiebreakOrder: idx + 1
            }
          });
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async applyMatchScoreAndProgression(params: {
    entryId: string;
    matchId: string;
    update: UpdateMatchScorePersistenceInput;
    clearedDownstreamMatchIds: string[];
    downstreamSlotUpdates: Array<{
      targetMatchId: string;
      slot: 1 | 2;
      participantId: string | null;
    }>;
    nextEngineStatus: TournamentEngineStatus;
  }): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        if (params.update.delegated) {
          await claimDelegatedResult(tx, params.entryId, params.matchId, params.update.delegated);
        }
        if (params.update.correction) {
          const { actorUserId, ...previous } = params.update.correction;
          await tx.adminAuditLog.create({
            data: {
              actorUserId,
              action: "TOURNAMENT_RESULT_CORRECTED",
              entityType: "TournamentMatch",
              entityId: params.matchId,
              metadata: {
                previous,
                next: {
                  status: params.update.status,
                  winnerId: params.update.winnerId,
                  setScores: params.update.setScores
                }
              }
            }
          });
        }
        const directTargetIds = new Set(
          params.downstreamSlotUpdates.map((u) => u.targetMatchId)
        );
        const indirectDownstreamIds = params.clearedDownstreamMatchIds.filter(
          (id) => !directTargetIds.has(id)
        );

        if (params.clearedDownstreamMatchIds.length > 0) {
          await tx.tournamentMatch.updateMany({
            where: {
              id: { in: params.clearedDownstreamMatchIds },
              tournamentCategoryEntryId: params.entryId
            },
            data: {
              status: PrismaTournamentMatchStatus.PENDING,
              winnerId: null,
              player1SetsWon: 0,
              player2SetsWon: 0,
              setScores: [] as unknown as Prisma.InputJsonValue,
              scoreboardSessionId: null,
              umpireUserId: null,
              scoringRevision: { increment: 1 }
            }
          });
        }

        if (indirectDownstreamIds.length > 0) {
          await tx.tournamentMatch.updateMany({
            where: {
              id: { in: indirectDownstreamIds },
              tournamentCategoryEntryId: params.entryId
            },
            data: {
              player1Id: null,
              player2Id: null
            }
          });
        }

        await tx.tournamentMatch.update({
          where: {
            id: params.matchId,
            ...(params.update.delegated ? {} : {
              OR: [{ umpireUserId: null }, { status: { in: ["COMPLETED", "WALKOVER"] } }]
            })
          },
          data: {
            scoringRevision: { increment: 1 },
            status: params.update.status as PrismaTournamentMatchStatus,
            winnerId: params.update.winnerId,
            player1SetsWon: params.update.player1SetsWon,
            player2SetsWon: params.update.player2SetsWon,
            setScores: params.update.setScores as unknown as Prisma.InputJsonValue,
            ...(params.update.tableNumber !== undefined
              ? { tableNumber: params.update.tableNumber }
              : {}),
            ...(params.update.matchTime !== undefined
              ? { matchTime: params.update.matchTime }
              : {})
          }
        }).catch((error: unknown) => {
          if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
            throw new AppError({
              code: "TOURNAMENT_MATCH_CONFLICT",
              messageKey: "errors.tournament.match_conflict",
              statusCode: 409
            });
          }
          throw error;
        });

        for (const slotUpdate of params.downstreamSlotUpdates) {
          await tx.tournamentMatch.update({
            where: { id: slotUpdate.targetMatchId },
            data: {
              ...(slotUpdate.slot === 1
                ? { player1Id: slotUpdate.participantId }
                : { player2Id: slotUpdate.participantId }),
              umpireUserId: null,
              scoreboardSessionId: null,
              scoringRevision: { increment: 1 }
            }
          });
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: params.entryId },
          data: {
            engineStatus:
              params.nextEngineStatus as PrismaTournamentEngineStatus,
            publishedAt: null
          }
        });
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async updateMatchSchedule(
    entryId: string,
    matchId: string,
    tableNumber: string | null,
    matchTime: string | null
  ): Promise<void> {
    try {
      await this.prisma.tournamentMatch.updateMany({
        where: {
          id: matchId,
          tournamentCategoryEntryId: entryId
        },
        data: {
          tableNumber,
          matchTime
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async attachScoreboardSession(
    entryId: string,
    matchId: string,
    scoreboardSessionId: string
  ): Promise<void> {
    try {
      const attached = await this.prisma.tournamentMatch.updateMany({
        where: {
          id: matchId,
          tournamentCategoryEntryId: entryId,
          umpireUserId: null,
          scoreboardSessionId: null
        },
        data: {
          scoreboardSessionId,
          scoringRevision: { increment: 1 },
          status: PrismaTournamentMatchStatus.IN_PROGRESS
        }
      });
      if (!attached.count) throw new AppError({
        code: "TOURNAMENT_MATCH_CONFLICT",
        messageKey: "errors.tournament.match_conflict",
        statusCode: 409
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async publishPlacementsToResults(params: {
    entryId: string;
    tournamentId: string;
    participantPlacements: Array<{ participantId: string; finalPlacement: number }>;
    results: SaveStageResultPersistenceRow[];
  }): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const item of params.participantPlacements) {
          await tx.tournamentParticipant.updateMany({
            where: {
              id: item.participantId,
              tournamentCategoryEntryId: params.entryId
            },
            data: {
              finalPlacement: item.finalPlacement
            }
          });
        }

        await tx.tournamentResult.deleteMany({
          where: { tournamentCategoryEntryId: params.entryId }
        });

        if (params.results.length > 0) {
          await tx.tournamentResult.createMany({
            data: params.results.map((r) => ({
              tournamentCategoryEntryId: params.entryId,
              leaguePlayerId: r.leaguePlayerId,
              partnerPlayerId: r.partnerPlayerId,
              placement: r.placement,
              pointsAwarded: r.pointsAwarded,
              isWalkover: r.isWalkover
            }))
          });
        }

        await tx.tournamentCategoryEntry.update({
          where: { id: params.entryId },
          data: {
            status: PrismaTournamentCategoryEntryStatus.ACTIVE,
            engineStatus: PrismaTournamentEngineStatus.COMPLETED,
            publishedAt: new Date()
          }
        });

        await tx.tournament.update({
          where: { id: params.tournamentId },
          data: {
            status: PrismaTournamentStatus.COMPLETED
          }
        });
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }
}
