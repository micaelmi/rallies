import type { PrismaClient } from "@prisma/client";

export class TournamentManagersRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public findScope(id: string) {
    return this.prisma.tournament.findUnique({
      where: { id },
      select: { createdById: true, league: { select: { ownerId: true } } }
    });
  }

  public async hasGrant(tournamentId: string, userId: string) {
    return (await this.prisma.tournamentManager.count({
      where: { tournamentId, userId }
    })) > 0;
  }

  public async list(tournamentId: string) {
    const grants = await this.prisma.tournamentManager.findMany({
      where: { tournamentId },
      orderBy: [{ createdAt: "asc" }, { userId: "asc" }],
      select: {
        userId: true,
        user: { select: { fullName: true, avatarUrl: true, profile: { select: { username: true } } } }
      }
    });
    return grants.map(({ userId, user }) => ({
      userId, name: user.fullName, username: user.profile?.username ?? null, avatarUrl: user.avatarUrl
    }));
  }

  public findAccount(username: string) {
    return this.prisma.profile.findUnique({ where: { username }, select: { userId: true } });
  }

  public async grant(tournamentId: string, userId: string, grantedById: string) {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.tournamentManager.createMany({
        data: { tournamentId, userId, grantedById },
        skipDuplicates: true
      });
      if (result.count) await tx.adminAuditLog.create({
        data: {
          actorUserId: grantedById, action: "TOURNAMENT_MANAGER_GRANTED",
          entityType: "Tournament", entityId: tournamentId, metadata: { userId }
        }
      });
    });
  }

  public async revoke(tournamentId: string, userId: string, actorUserId: string) {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.tournamentManager.deleteMany({ where: { tournamentId, userId } });
      if (result.count) await tx.adminAuditLog.create({
        data: {
          actorUserId, action: "TOURNAMENT_MANAGER_REVOKED",
          entityType: "Tournament", entityId: tournamentId, metadata: { userId }
        }
      });
    });
  }
}
