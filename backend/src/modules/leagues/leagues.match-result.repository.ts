import type { Prisma } from "@prisma/client";
import { AppError } from "../../shared/errors/app-error.js";
import type { DelegatedMatchWrite } from "./leagues.tournaments.types.js";
import { PrismaScoreboardRepository } from "../scoreboard/scoreboard.repository.js";

export async function claimDelegatedResult(
  tx: Prisma.TransactionClient,
  entryId: string,
  matchId: string,
  delegated: DelegatedMatchWrite
) {
  const result = await tx.tournamentMatch.updateMany({
    where: {
      id: matchId, tournamentCategoryEntryId: entryId,
      umpireUserId: delegated.userId, scoringRevision: delegated.revision,
      scoreboardSessionId: delegated.history?.sessionId ?? null,
      status: { in: ["PENDING", "IN_PROGRESS"] }
    },
    data: { scoringRevision: { increment: 1 } }
  });
  if (!result.count) throw new AppError({
    code: "TOURNAMENT_MATCH_CONFLICT",
    messageKey: "errors.tournament.match_conflict",
    statusCode: 409
  });
  if (delegated.history) await PrismaScoreboardRepository.saveHistory(tx, delegated.history);
  await tx.adminAuditLog.create({
    data: {
      actorUserId: delegated.userId, action: "TOURNAMENT_UMPIRE_RESULT",
      entityType: "TournamentMatch", entityId: matchId,
      metadata: {
        revision: delegated.revision,
        ...(delegated.manualResultKey ? { manualResultKey: delegated.manualResultKey } : {})
      }
    }
  });
}
