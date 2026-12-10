export type NotificationType =
  | "LEAGUE_PLAYER_INVITE"
  | "TOURNAMENT_PLAYER_INVITE"
  | "TOURNAMENT_RESULT_LINKED"
  | "CLUB_INVITE"
  | "CLUB_JOIN_REQUEST"
  | "CLUB_JOIN_APPROVED"
  | "CLUB_JOIN_REJECTED"
  | "CLUB_ANNOUNCEMENT"
  | "NEW_FOLLOWER";

export type NotificationActionStatus =
  | "NONE"
  | "PENDING"
  | "ACCEPTED"
  | "DECLINED"
  | "EXPIRED";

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
  payload: Record<string, unknown>;
  readAt: string | null;
  actedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ListNotificationsResponse = {
  items: NotificationView[];
  unreadCount: number;
  page: number;
  limit: number;
  total: number;
};

export const NOTIFICATIONS_UPDATED_EVENT = "rallies:notifications-updated";

export const dispatchNotificationsUpdated = (): void => {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
};
