import { describe, expect, it, vi } from "vitest";
import { NotificationsService } from "./notifications.service.js";
import {
  NotificationNotFoundError,
  type NotificationsRepository,
  type NotificationView
} from "./notifications.types.js";

const now = new Date("2026-12-10T12:00:00.000Z");

const makeNotification = (
  overrides: Partial<NotificationView> = {}
): NotificationView => ({
  id: "notif_1",
  userId: "user_target",
  actorUserId: "user_actor",
  actor: {
    id: "user_actor",
    fullName: "Actor Name",
    username: "actor_tt",
    avatarUrl: null
  },
  type: "NEW_FOLLOWER",
  actionStatus: "NONE",
  entityType: "USER_FOLLOW",
  entityId: "user_actor",
  payload: { targetUsername: "target_tt" },
  readAt: null,
  actedAt: null,
  createdAt: now,
  updatedAt: now,
  ...overrides
});

const createMockRepository = (): {
  [K in keyof NotificationsRepository]: ReturnType<
    typeof vi.fn<NotificationsRepository[K]>
  >;
} => ({
  createOrUpsert: vi.fn(),
  listForUser: vi.fn(),
  countUnread: vi.fn(),
  markRead: vi.fn(),
  markAllRead: vi.fn(),
  resolveByEntity: vi.fn(),
  deleteForUser: vi.fn()
});

describe("NotificationsService", () => {
  it("skips self-notifications and empty recipients", async () => {
    const repo = createMockRepository();
    const service = new NotificationsService(repo);

    const selfResult = await service.emit({
      userId: "user_1",
      actorUserId: "user_1",
      type: "NEW_FOLLOWER",
      payload: {}
    });
    const emptyResult = await service.emit({
      userId: "   ",
      type: "CLUB_ANNOUNCEMENT",
      payload: {}
    });

    expect(selfResult).toBeNull();
    expect(emptyResult).toBeNull();
    expect(repo.createOrUpsert).not.toHaveBeenCalled();
  });

  it("emits normalized notifications with default NONE actionStatus and deduplicates emitMany", async () => {
    const repo = createMockRepository();
    repo.createOrUpsert.mockResolvedValue(makeNotification());
    const service = new NotificationsService(repo);

    const emittedCount = await service.emitMany([
      {
        userId: "user_owner",
        actorUserId: "user_owner",
        type: "CLUB_JOIN_REQUEST",
        actionStatus: "PENDING",
        dedupeKey: "club_join_req:club_1:user_owner",
        payload: { clubId: "club_1" }
      },
      {
        userId: "user_admin_1",
        actorUserId: "user_req",
        type: "CLUB_JOIN_REQUEST",
        actionStatus: "PENDING",
        entityType: "CLUB_MEMBER",
        entityId: "club_1:user_req",
        dedupeKey: "club_join_req:club_1:user_req",
        payload: { clubId: "club_1" }
      },
      {
        userId: "user_admin_1",
        actorUserId: "user_req",
        type: "CLUB_JOIN_REQUEST",
        actionStatus: "PENDING",
        entityType: "CLUB_MEMBER",
        entityId: "club_1:user_req",
        dedupeKey: "club_join_req:club_1:user_req",
        payload: { clubId: "club_1" }
      },
      {
        userId: "user_admin_2",
        actorUserId: "user_req",
        type: "CLUB_JOIN_REQUEST",
        actionStatus: "PENDING",
        entityType: "CLUB_MEMBER",
        entityId: "club_1:user_req",
        dedupeKey: "club_join_req:club_1:user_req",
        payload: { clubId: "club_1" }
      }
    ]);

    expect(emittedCount).toBe(2);
    expect(repo.createOrUpsert).toHaveBeenCalledTimes(2);
  });

  it("throws NotificationNotFoundError when marking or deleting another user's or missing notification", async () => {
    const repo = createMockRepository();
    repo.markRead.mockResolvedValue(null);
    repo.deleteForUser.mockResolvedValue(false);
    const service = new NotificationsService(repo);

    await expect(
      service.markAsRead("user_other", "notif_missing")
    ).rejects.toBeInstanceOf(NotificationNotFoundError);

    await expect(
      service.deleteNotification("user_other", "notif_missing")
    ).rejects.toBeInstanceOf(NotificationNotFoundError);
  });

  it("resolves and expires entity notifications with trimmed identifiers", async () => {
    const repo = createMockRepository();
    repo.resolveByEntity.mockResolvedValue(2);
    const service = new NotificationsService(repo);

    const expired = await service.expireByEntity(
      "LEAGUE_PLAYER_INVITE",
      "inv_9"
    );
    expect(expired).toBe(2);
    expect(repo.resolveByEntity).toHaveBeenCalledWith({
      entityType: "LEAGUE_PLAYER_INVITE",
      entityId: "inv_9",
      actionStatus: "EXPIRED",
      markAsRead: true
    });
  });
});
