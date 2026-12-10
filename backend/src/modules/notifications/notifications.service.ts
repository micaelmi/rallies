import {
  NotificationNotFoundError,
  type DeleteNotificationResponse,
  type EmitNotificationInput,
  type ListNotificationsParams,
  type ListNotificationsResponse,
  type MarkAllReadResponse,
  type NotificationsRepository,
  type NotificationsWriter,
  type NotificationView,
  type ResolveNotificationsByEntityInput,
  type UnreadCountResponse
} from "./notifications.types.js";

export class NotificationsService implements NotificationsWriter {
  public constructor(
    private readonly notificationsRepository: NotificationsRepository
  ) {}

  public async emit(
    input: EmitNotificationInput
  ): Promise<NotificationView | null> {
    const recipientId = input.userId.trim();
    const actorId = input.actorUserId?.trim() || null;

    if (!recipientId) {
      return null;
    }

    if (actorId && actorId === recipientId) {
      return null;
    }

    const dedupeKey = input.dedupeKey?.trim() || null;

    return this.notificationsRepository.createOrUpsert({
      userId: recipientId,
      actorUserId: actorId,
      type: input.type,
      actionStatus: input.actionStatus ?? "NONE",
      entityType: input.entityType?.trim() || null,
      entityId: input.entityId?.trim() || null,
      dedupeKey,
      payload: input.payload
    });
  }

  public async emitMany(inputs: EmitNotificationInput[]): Promise<number> {
    const seen = new Set<string>();
    const filtered: EmitNotificationInput[] = [];

    for (const item of inputs) {
      const recipientId = item.userId.trim();
      const actorId = item.actorUserId?.trim() || null;

      if (!recipientId || (actorId && actorId === recipientId)) {
        continue;
      }

      const dedupeKey = item.dedupeKey?.trim();
      if (dedupeKey) {
        const composite = `${recipientId}::${dedupeKey}`;
        if (seen.has(composite)) {
          continue;
        }
        seen.add(composite);
      }

      filtered.push({
        ...item,
        userId: recipientId,
        actorUserId: actorId,
        dedupeKey: dedupeKey ?? null
      });
    }

    let emitted = 0;
    for (const item of filtered) {
      const created = await this.emit(item);
      if (created) {
        emitted += 1;
      }
    }

    return emitted;
  }

  public async resolveByEntity(
    input: ResolveNotificationsByEntityInput
  ): Promise<number> {
    if (!input.entityType.trim() || !input.entityId.trim()) {
      return 0;
    }

    return this.notificationsRepository.resolveByEntity({
      ...input,
      entityType: input.entityType.trim(),
      entityId: input.entityId.trim()
    });
  }

  public async expireByEntity(
    entityType: string,
    entityId: string
  ): Promise<number> {
    return this.resolveByEntity({
      entityType,
      entityId,
      actionStatus: "EXPIRED",
      markAsRead: true
    });
  }

  public async listNotifications(
    userId: string,
    params: ListNotificationsParams
  ): Promise<ListNotificationsResponse> {
    const result = await this.notificationsRepository.listForUser(
      userId,
      params
    );

    return {
      items: result.items,
      unreadCount: result.unreadCount,
      page: params.page,
      limit: params.limit,
      total: result.total
    };
  }

  public async getUnreadCount(userId: string): Promise<UnreadCountResponse> {
    const unreadCount = await this.notificationsRepository.countUnread(userId);
    return { unreadCount };
  }

  public async markAsRead(
    userId: string,
    notificationId: string
  ): Promise<NotificationView> {
    const updated = await this.notificationsRepository.markRead(
      userId,
      notificationId
    );
    if (!updated) {
      throw new NotificationNotFoundError(notificationId);
    }
    return updated;
  }

  public async markAllAsRead(userId: string): Promise<MarkAllReadResponse> {
    const updatedCount = await this.notificationsRepository.markAllRead(userId);
    return { updatedCount };
  }

  public async deleteNotification(
    userId: string,
    notificationId: string
  ): Promise<DeleteNotificationResponse> {
    const deleted = await this.notificationsRepository.deleteForUser(
      userId,
      notificationId
    );
    if (!deleted) {
      throw new NotificationNotFoundError(notificationId);
    }
    return { deleted: true };
  }
}
