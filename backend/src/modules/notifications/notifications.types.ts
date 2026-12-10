import { AppError } from "../../shared/errors/app-error.js";

export const NOTIFICATION_TYPES = [
  "LEAGUE_PLAYER_INVITE",
  "TOURNAMENT_PLAYER_INVITE",
  "TOURNAMENT_RESULT_LINKED",
  "CLUB_INVITE",
  "CLUB_JOIN_REQUEST",
  "CLUB_JOIN_APPROVED",
  "CLUB_JOIN_REJECTED",
  "CLUB_ANNOUNCEMENT",
  "NEW_FOLLOWER"
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_ACTION_STATUSES = [
  "NONE",
  "PENDING",
  "ACCEPTED",
  "DECLINED",
  "EXPIRED"
] as const;

export type NotificationActionStatus =
  (typeof NOTIFICATION_ACTION_STATUSES)[number];

export type NotificationResolutionStatus = "ACCEPTED" | "DECLINED" | "EXPIRED";

export type NotificationPayload = Record<string, unknown>;

export type NotificationActorSummary = {
  id: string;
  fullName: string | null;
  username: string | null;
  avatarUrl: string | null;
};

export type NotificationView = {
  id: string;
  userId: string;
  actorUserId: string | null;
  actor: NotificationActorSummary | null;
  type: NotificationType;
  actionStatus: NotificationActionStatus;
  entityType: string | null;
  entityId: string | null;
  payload: NotificationPayload;
  readAt: Date | null;
  actedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type EmitNotificationInput = {
  userId: string;
  actorUserId?: string | null | undefined;
  type: NotificationType;
  actionStatus?: NotificationActionStatus | undefined;
  entityType?: string | null | undefined;
  entityId?: string | null | undefined;
  dedupeKey?: string | null | undefined;
  payload: NotificationPayload;
};

export type ResolveNotificationsByEntityInput = {
  entityType: string;
  entityId: string;
  actionStatus: NotificationResolutionStatus;
  userId?: string | undefined;
  markAsRead?: boolean | undefined;
};

export type ListNotificationsQuery = {
  unreadOnly?: "true" | "false" | undefined;
  page: number;
  limit: number;
};

export type ListNotificationsParams = {
  unreadOnly: boolean;
  page: number;
  limit: number;
};

export type NotificationIdParams = {
  id: string;
};

export type ListNotificationsResponse = {
  items: NotificationView[];
  unreadCount: number;
  page: number;
  limit: number;
  total: number;
};

export type UnreadCountResponse = {
  unreadCount: number;
};

export type MarkAllReadResponse = {
  updatedCount: number;
};

export type DeleteNotificationResponse = {
  deleted: true;
};

export interface NotificationsWriter {
  emit(input: EmitNotificationInput): Promise<NotificationView | null>;
  emitMany(inputs: EmitNotificationInput[]): Promise<number>;
  resolveByEntity(input: ResolveNotificationsByEntityInput): Promise<number>;
  expireByEntity(entityType: string, entityId: string): Promise<number>;
}

export interface NotificationsRepository {
  createOrUpsert(input: {
    userId: string;
    actorUserId: string | null;
    type: NotificationType;
    actionStatus: NotificationActionStatus;
    entityType: string | null;
    entityId: string | null;
    dedupeKey: string | null;
    payload: NotificationPayload;
  }): Promise<NotificationView>;

  listForUser(
    userId: string,
    params: ListNotificationsParams
  ): Promise<{
    items: NotificationView[];
    unreadCount: number;
    total: number;
  }>;

  countUnread(userId: string): Promise<number>;

  markRead(userId: string, id: string): Promise<NotificationView | null>;

  markAllRead(userId: string): Promise<number>;

  resolveByEntity(input: ResolveNotificationsByEntityInput): Promise<number>;

  deleteForUser(userId: string, id: string): Promise<boolean>;
}

export class NotificationNotFoundError extends AppError {
  public constructor(id: string) {
    super({
      code: "NOTIFICATION_NOT_FOUND",
      messageKey: "errors.notifications.not_found",
      statusCode: 404,
      details: { id }
    });
  }
}
