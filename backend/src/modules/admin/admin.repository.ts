import type {
  ClubStatus,
  EventStatus,
  Prisma,
  PrismaClient,
  ProfileStatus
} from "@prisma/client";
import type {
  AdminAuditInput,
  AdminAuditLogRecord,
  AdminRepository,
  AuditLogQueryResult,
  PaginatedModeratableEntities
} from "./admin.types.js";

const toAuditMetadata = (
  value: unknown
): Record<string, unknown> | null => {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
};

const toAdminAuditLogRecord = (row: {
  id: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string | null;
  metadata: unknown;
  createdAt: Date;
  actorUser?: { email: string } | null;
}): AdminAuditLogRecord => ({
  id: row.id,
  actorUserId: row.actorUserId,
  actorEmail: row.actorUser?.email ?? null,
  action: row.action,
  entityType: row.entityType,
  entityId: row.entityId,
  reason: row.reason,
  metadata: toAuditMetadata(row.metadata),
  createdAt: row.createdAt
});

export class PrismaAdminRepository implements AdminRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async getAuditLogs(
    page: number,
    limit: number,
    userId?: string
  ): Promise<AuditLogQueryResult> {
    const skip = (page - 1) * limit;
    const ledgerWhere: Prisma.LedgerEntryWhereInput = userId
      ? { wallet: { userId } }
      : {};
    const auditWhere: Prisma.AdminAuditLogWhereInput = userId
      ? { actorUserId: userId }
      : {};

    const [
      ledgerRows,
      totalLedgerEntries,
      auditRows,
      totalAuditLogs
    ] = await Promise.all([
      this.prisma.ledgerEntry.findMany({
        where: ledgerWhere,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          wallet: {
            select: {
              userId: true,
              user: { select: { email: true } }
            }
          }
        }
      }),
      this.prisma.ledgerEntry.count({ where: ledgerWhere }),
      this.prisma.adminAuditLog.findMany({
        where: auditWhere,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          actorUser: { select: { email: true } }
        }
      }),
      this.prisma.adminAuditLog.count({ where: auditWhere })
    ]);

    return {
      ledgerEntries: ledgerRows.map((entry) => ({
        id: entry.id,
        walletId: entry.walletId,
        userId: entry.wallet.userId,
        userEmail: entry.wallet.user?.email ?? null,
        type: entry.type,
        amount: entry.amount,
        referenceType: entry.referenceType,
        referenceId: entry.referenceId,
        description: entry.description,
        createdAt: entry.createdAt
      })),
      auditLogs: auditRows.map(toAdminAuditLogRecord),
      page,
      limit,
      totalLedgerEntries,
      totalAuditLogs
    };
  }

  public async moderateClub(
    clubId: string,
    status: ClubStatus,
    audit: AdminAuditInput
  ): Promise<{ id: string; status: ClubStatus; auditLogId: string } | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.club.findUnique({
        where: { id: clubId },
        select: { id: true, status: true }
      });

      if (!existing) {
        return null;
      }

      const updated = await tx.club.update({
        where: { id: clubId },
        data: { status },
        select: { id: true, status: true }
      });

      const auditEntry = await tx.adminAuditLog.create({
        data: {
          actorUserId: audit.actorUserId,
          action: audit.action,
          entityType: audit.entityType,
          entityId: audit.entityId,
          reason: audit.reason ?? null,
          metadata: {
            previousStatus: existing.status,
            newStatus: updated.status,
            ...(audit.metadata ?? {})
          } as Prisma.InputJsonValue
        },
        select: { id: true }
      });

      return {
        id: updated.id,
        status: updated.status,
        auditLogId: auditEntry.id
      };
    });
  }

  public async moderateEvent(
    eventId: string,
    status: EventStatus,
    audit: AdminAuditInput
  ): Promise<{ id: string; status: EventStatus; auditLogId: string } | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.event.findUnique({
        where: { id: eventId },
        select: { id: true, status: true }
      });

      if (!existing) {
        return null;
      }

      const updated = await tx.event.update({
        where: { id: eventId },
        data: { status },
        select: { id: true, status: true }
      });

      const auditEntry = await tx.adminAuditLog.create({
        data: {
          actorUserId: audit.actorUserId,
          action: audit.action,
          entityType: audit.entityType,
          entityId: audit.entityId,
          reason: audit.reason ?? null,
          metadata: {
            previousStatus: existing.status,
            newStatus: updated.status,
            ...(audit.metadata ?? {})
          } as Prisma.InputJsonValue
        },
        select: { id: true }
      });

      return {
        id: updated.id,
        status: updated.status,
        auditLogId: auditEntry.id
      };
    });
  }

  public async moderateProfile(
    profileIdOrUserId: string,
    status: ProfileStatus,
    audit: AdminAuditInput
  ): Promise<{ id: string; status: ProfileStatus; auditLogId: string } | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.profile.findFirst({
        where: {
          OR: [{ id: profileIdOrUserId }, { userId: profileIdOrUserId }]
        },
        select: { id: true, status: true }
      });

      if (!existing) {
        return null;
      }

      const updated = await tx.profile.update({
        where: { id: existing.id },
        data: { status },
        select: { id: true, status: true }
      });

      const auditEntry = await tx.adminAuditLog.create({
        data: {
          actorUserId: audit.actorUserId,
          action: audit.action,
          entityType: audit.entityType,
          entityId: updated.id,
          reason: audit.reason ?? null,
          metadata: {
            previousStatus: existing.status,
            newStatus: updated.status,
            ...(audit.metadata ?? {})
          } as Prisma.InputJsonValue
        },
        select: { id: true }
      });

      return {
        id: updated.id,
        status: updated.status,
        auditLogId: auditEntry.id
      };
    });
  }

  public async recordAdminAuditLog(
    audit: AdminAuditInput
  ): Promise<AdminAuditLogRecord> {
    const created = await this.prisma.adminAuditLog.create({
      data: {
        actorUserId: audit.actorUserId,
        action: audit.action,
        entityType: audit.entityType,
        entityId: audit.entityId,
        reason: audit.reason ?? null,
        metadata: (audit.metadata ?? null) as Prisma.InputJsonValue
      },
      include: {
        actorUser: { select: { email: true } }
      }
    });

    return toAdminAuditLogRecord(created);
  }

  public async searchModeratableEntities(
    entityType: "CLUB" | "EVENT",
    query: string | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedModeratableEntities> {
    const skip = (page - 1) * limit;
    const trimmed = query?.trim();

    if (entityType === "CLUB") {
      const where: Prisma.ClubWhereInput = trimmed
        ? {
            OR: [
              { name: { contains: trimmed, mode: "insensitive" } },
              { slug: { contains: trimmed, mode: "insensitive" } },
              { city: { contains: trimmed, mode: "insensitive" } }
            ]
          }
        : {};

      const [rows, total] = await Promise.all([
        this.prisma.club.findMany({
          where,
          orderBy: { updatedAt: "desc" },
          skip,
          take: limit,
          select: {
            id: true,
            name: true,
            status: true,
            city: true,
            state: true,
            updatedAt: true
          }
        }),
        this.prisma.club.count({ where })
      ]);

      return {
        items: rows.map((row) => ({
          entityType: "CLUB",
          id: row.id,
          title: row.name,
          status: row.status,
          city: row.city,
          state: row.state,
          updatedAt: row.updatedAt
        })),
        page,
        limit,
        total
      };
    }

    const where: Prisma.EventWhereInput = trimmed
      ? {
          OR: [
            { title: { contains: trimmed, mode: "insensitive" } },
            { city: { contains: trimmed, mode: "insensitive" } }
          ]
        }
      : {};

    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          status: true,
          city: true,
          state: true,
          updatedAt: true
        }
      }),
      this.prisma.event.count({ where })
    ]);

    return {
      items: rows.map((row) => ({
        entityType: "EVENT",
        id: row.id,
        title: row.title,
        status: row.status,
        city: row.city,
        state: row.state,
        updatedAt: row.updatedAt
      })),
      page,
      limit,
      total
    };
  }
}
