import {
  NotificationActionStatus as PrismaNotificationActionStatus,
  type NotificationType as PrismaNotificationType,
  type Prisma,
  type PrismaClient
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import type {
  ListNotificationsParams,
  NotificationActionStatus,
  NotificationPayload,
  NotificationsRepository,
  NotificationType,
  NotificationView,
  ResolveNotificationsByEntityInput
} from "./notifications.types.js";

const notificationSelect = {
  id: true,
  userId: true,
  actorUserId: true,
  type: true,
  actionStatus: true,
  entityType: true,
  entityId: true,
  payload: true,
  readAt: true,
  actedAt: true,
  createdAt: true,
  updatedAt: true,
  actor: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      fullName: true,
      avatarUrl: true,
      profile: {
        select: {
          username: true
        }
      }
    }
  }
} satisfies Prisma.NotificationSelect;

const resolveActorFullName = (actor?: {
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
} | null): string | null => {
  if (!actor) return null;
  const full = actor.fullName?.trim();
  if (full) return full;
  const combined = [actor.firstName?.trim(), actor.lastName?.trim()]
    .filter(Boolean)
    .join(" ")
    .trim();
  return combined || null;
};

const normalizePayload = (value: Prisma.JsonValue): NotificationPayload => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as NotificationPayload;
  }
  return {};
};

const toNotificationView = (
  record: Prisma.NotificationGetPayload<{ select: typeof notificationSelect }>
): NotificationView => ({
  id: record.id,
  userId: record.userId,
  actorUserId: record.actorUserId ?? null,
  actor: record.actor
    ? {
        id: record.actor.id,
        fullName: resolveActorFullName(record.actor),
        username: record.actor.profile?.username ?? null,
        avatarUrl: record.actor.avatarUrl ?? null
      }
    : null,
  type: record.type as NotificationType,
  actionStatus: record.actionStatus as NotificationActionStatus,
  entityType: record.entityType ?? null,
  entityId: record.entityId ?? null,
  payload: normalizePayload(record.payload),
  readAt: record.readAt ?? null,
  actedAt: record.actedAt ?? null,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

export class PrismaNotificationsRepository implements NotificationsRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async createOrUpsert(input: {
    userId: string;
    actorUserId: string | null;
    type: NotificationType;
    actionStatus: NotificationActionStatus;
    entityType: string | null;
    entityId: string | null;
    dedupeKey: string | null;
    payload: NotificationPayload;
  }): Promise<NotificationView> {
    try {
      const payloadJson = input.payload as Prisma.InputJsonValue;

      if (input.dedupeKey) {
        const record = await this.prisma.notification.upsert({
          where: {
            userId_dedupeKey: {
              userId: input.userId,
              dedupeKey: input.dedupeKey
            }
          },
          create: {
            userId: input.userId,
            actorUserId: input.actorUserId,
            type: input.type as PrismaNotificationType,
            actionStatus: input.actionStatus as PrismaNotificationActionStatus,
            entityType: input.entityType,
            entityId: input.entityId,
            dedupeKey: input.dedupeKey,
            payload: payloadJson
          },
          update: {
            actorUserId: input.actorUserId,
            type: input.type as PrismaNotificationType,
            actionStatus: input.actionStatus as PrismaNotificationActionStatus,
            entityType: input.entityType,
            entityId: input.entityId,
            payload: payloadJson,
            readAt: null,
            actedAt: null
          },
          select: notificationSelect
        });

        return toNotificationView(record);
      }

      const record = await this.prisma.notification.create({
        data: {
          userId: input.userId,
          actorUserId: input.actorUserId,
          type: input.type as PrismaNotificationType,
          actionStatus: input.actionStatus as PrismaNotificationActionStatus,
          entityType: input.entityType,
          entityId: input.entityId,
          dedupeKey: null,
          payload: payloadJson
        },
        select: notificationSelect
      });

      return toNotificationView(record);
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async listForUser(
    userId: string,
    params: ListNotificationsParams
  ): Promise<{
    items: NotificationView[];
    unreadCount: number;
    total: number;
  }> {
    try {
      const where: Prisma.NotificationWhereInput = {
        userId,
        ...(params.unreadOnly ? { readAt: null } : {})
      };

      const skip = (params.page - 1) * params.limit;

      const [rows, total, unreadCount] = await Promise.all([
        this.prisma.notification.findMany({
          where,
          orderBy: [{ createdAt: "desc" }],
          skip,
          take: params.limit,
          select: notificationSelect
        }),
        this.prisma.notification.count({ where }),
        this.prisma.notification.count({
          where: { userId, readAt: null }
        })
      ]);

      return {
        items: rows.map(toNotificationView),
        unreadCount,
        total
      };
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async countUnread(userId: string): Promise<number> {
    try {
      return await this.prisma.notification.count({
        where: { userId, readAt: null }
      });
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async markRead(
    userId: string,
    id: string
  ): Promise<NotificationView | null> {
    try {
      const existing = await this.prisma.notification.findFirst({
        where: { id, userId },
        select: notificationSelect
      });

      if (!existing) {
        return null;
      }

      if (existing.readAt !== null) {
        return toNotificationView(existing);
      }

      const updated = await this.prisma.notification.update({
        where: { id: existing.id },
        data: { readAt: new Date() },
        select: notificationSelect
      });

      return toNotificationView(updated);
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async markAllRead(userId: string): Promise<number> {
    try {
      const result = await this.prisma.notification.updateMany({
        where: { userId, readAt: null },
        data: { readAt: new Date() }
      });

      return result.count;
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async resolveByEntity(
    input: ResolveNotificationsByEntityInput
  ): Promise<number> {
    try {
      const now = new Date();
      const result = await this.prisma.notification.updateMany({
        where: {
          entityType: input.entityType,
          entityId: input.entityId,
          actionStatus: PrismaNotificationActionStatus.PENDING,
          ...(input.userId ? { userId: input.userId } : {})
        },
        data: {
          actionStatus: input.actionStatus as PrismaNotificationActionStatus,
          actedAt: now,
          ...(input.markAsRead !== false ? { readAt: now } : {})
        }
      });

      return result.count;
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async deleteForUser(userId: string, id: string): Promise<boolean> {
    try {
      const result = await this.prisma.notification.deleteMany({
        where: { id, userId }
      });

      return result.count > 0;
    } catch (error) {
      throw mapPrismaError(error);
    }
  }
}
