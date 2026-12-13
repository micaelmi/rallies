import { describe, expect, it, vi } from "vitest";
import type { NotificationsWriter } from "../notifications/notifications.types.js";
import { ClubAnnouncementsService } from "./clubs.announcements.service.js";
import {
  ClubAnnouncementNotFoundError,
  ClubAnnouncementPinLimitError,
  ClubAnnouncementRateLimitError,
  type AnnouncementStatus,
  type AnnouncementVisibility,
  type ClubAnnouncementClubRecord,
  type ClubAnnouncementsRepository,
  type ClubAnnouncementView
} from "./clubs.announcements.types.js";
import {
  ClubNotFoundError,
  UnauthorizedClubActionError,
  type ClubMemberRole
} from "./clubs.types.js";

function createInMemoryAnnouncementsHarness(options?: {
  club?: Partial<ClubAnnouncementClubRecord>;
  rolesByUserId?: Record<string, ClubMemberRole>;
  activeMemberIds?: string[];
  initialItems?: ClubAnnouncementView[];
}) {
  const club: ClubAnnouncementClubRecord = {
    id: "club_1",
    slug: "spin-club",
    name: "Spin Club",
    logoUrl: null,
    ownerId: "user_owner",
    status: "ACTIVE",
    ...options?.club
  };
  const roles = new Map<string, ClubMemberRole>(
    Object.entries(options?.rolesByUserId ?? {})
  );
  const activeMembers = options?.activeMemberIds ?? ["user_owner", "user_admin", "user_member"];
  const items: ClubAnnouncementView[] = [...(options?.initialItems ?? [])];
  let seq = items.length;

  const repository: ClubAnnouncementsRepository = {
    async findClubForAnnouncements(idOrSlug) {
      return idOrSlug === club.id || idOrSlug === club.slug ? club : null;
    },
    async findActiveMemberRole(clubId, userId) {
      if (clubId !== club.id) return null;
      return roles.get(userId) ?? null;
    },
    async listActiveMemberUserIds(clubId) {
      return clubId === club.id ? [...activeMembers] : [];
    },
    async countCreatedSince(clubId, since) {
      return items.filter(
        (item) => item.clubId === clubId && item.createdAt >= since
      ).length;
    },
    async countPinnedPublished(clubId, excludeId) {
      return items.filter(
        (item) =>
          item.clubId === clubId &&
          item.status === "PUBLISHED" &&
          item.isPinned &&
          item.id !== excludeId
      ).length;
    },
    async listByClub({ clubId, statuses, visibilities, page, limit }) {
      const filtered = items
        .filter(
          (item) =>
            item.clubId === clubId &&
            statuses.includes(item.status) &&
            visibilities.includes(item.visibility)
        )
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.createdAt.getTime() - a.createdAt.getTime();
        });
      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit),
        total: filtered.length
      };
    },
    async listFeedForUser({ userId, page, limit }) {
      if (!activeMembers.includes(userId)) {
        return { items: [], total: 0 };
      }
      const filtered = items
        .filter((item) => item.status === "PUBLISHED")
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((item) => ({
          ...item,
          clubSlug: club.slug,
          clubName: club.name,
          clubLogoUrl: club.logoUrl
        }));
      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit),
        total: filtered.length
      };
    },
    async findById(clubId, announcementId) {
      return (
        items.find(
          (item) => item.id === announcementId && item.clubId === clubId
        ) ?? null
      );
    },
    async create(input) {
      seq += 1;
      const now = new Date();
      const created: ClubAnnouncementView = {
        id: `ann_${seq}`,
        clubId: input.clubId,
        createdById: input.createdById,
        title: input.title,
        content: input.content,
        imageUrl: input.imageUrl,
        visibility: input.visibility,
        isPinned: input.isPinned,
        status: "PUBLISHED",
        createdAt: now,
        updatedAt: now,
        author: {
          id: input.createdById,
          fullName: "Club Manager",
          username: "manager",
          avatarUrl: null
        }
      };
      items.push(created);
      return created;
    },
    async update(announcementId, data) {
      const idx = items.findIndex((item) => item.id === announcementId);
      if (idx < 0) throw new Error("not found");
      const current = items[idx]!;
      const updated: ClubAnnouncementView = {
        ...current,
        title: data.title ?? current.title,
        content: data.content ?? current.content,
        imageUrl: data.imageUrl !== undefined ? data.imageUrl : current.imageUrl,
        visibility: (data.visibility ?? current.visibility) as AnnouncementVisibility,
        isPinned: data.isPinned ?? current.isPinned,
        status: (data.status ?? current.status) as AnnouncementStatus,
        updatedAt: new Date()
      };
      items[idx] = updated;
      return updated;
    },
    async delete(announcementId) {
      const idx = items.findIndex((item) => item.id === announcementId);
      if (idx >= 0) items.splice(idx, 1);
    }
  };

  const notifications: NotificationsWriter = {
    emit: vi.fn().mockResolvedValue(null),
    emitMany: vi.fn().mockResolvedValue(0),
    resolveByEntity: vi.fn().mockResolvedValue(0),
    expireByEntity: vi.fn().mockResolvedValue(0)
  };

  const service = new ClubAnnouncementsService(repository, notifications);
  return { service, notifications, items, club };
}

describe("ClubAnnouncementsService", () => {
  it("filters visibility by visitor vs active member vs manager and restricts archived access", async () => {
    const { service } = createInMemoryAnnouncementsHarness({
      rolesByUserId: {
        user_admin: "ADMIN",
        user_member: "MEMBER"
      }
    });

    await service.createAnnouncement(
      "club_1",
      { userId: "user_owner", role: "USER" },
      {
        title: "Members Training",
        content: "Bring your own towels.",
        visibility: "MEMBERS_ONLY",
        notifyMembers: false
      }
    );
    await service.createAnnouncement(
      "club_1",
      { userId: "user_admin", role: "USER" },
      {
        title: "Open Tournament",
        content: "Public weekend open.",
        visibility: "PUBLIC",
        isPinned: true,
        notifyMembers: false
      }
    );

    const visitorRes = await service.listClubAnnouncements("spin-club", {}, {});
    expect(visitorRes.canManage).toBe(false);
    expect(visitorRes.isActiveMember).toBe(false);
    expect(visitorRes.items.map((i) => i.title)).toEqual(["Open Tournament"]);

    const memberRes = await service.listClubAnnouncements(
      "spin-club",
      { userId: "user_member", role: "USER" },
      {}
    );
    expect(memberRes.canManage).toBe(false);
    expect(memberRes.isActiveMember).toBe(true);
    expect(memberRes.items.map((i) => i.title)).toEqual([
      "Open Tournament",
      "Members Training"
    ]);

    await expect(
      service.listClubAnnouncements(
        "spin-club",
        { userId: "user_member", role: "USER" },
        { status: "ARCHIVED" }
      )
    ).rejects.toBeInstanceOf(UnauthorizedClubActionError);

    const adminRes = await service.listClubAnnouncements(
      "spin-club",
      { userId: "user_admin", role: "USER" },
      { status: "ALL" }
    );
    expect(adminRes.canManage).toBe(true);
    expect(adminRes.items).toHaveLength(2);
  });

  it("fans out CLUB_ANNOUNCEMENT notifications excluding creator when notifyMembers is true, and never re-notifies on edit", async () => {
    const { service, notifications } = createInMemoryAnnouncementsHarness({
      rolesByUserId: { user_admin: "ADMIN", user_member: "MEMBER" },
      activeMemberIds: ["user_owner", "user_admin", "user_member"]
    });

    const created = await service.createAnnouncement(
      "club_1",
      { userId: "user_owner", role: "USER" },
      {
        title: "Schedule Update",
        content: "Friday courts open at 18:00.",
        notifyMembers: true
      }
    );

    expect(notifications.emitMany).toHaveBeenCalledTimes(1);
    const sent = vi.mocked(notifications.emitMany).mock.calls[0]![0];
    expect(sent.map((n) => n.userId)).toEqual(["user_admin", "user_member"]);
    expect(sent[0]?.type).toBe("CLUB_ANNOUNCEMENT");
    expect(sent[0]?.payload).toMatchObject({
      clubId: "club_1",
      clubSlug: "spin-club",
      clubName: "Spin Club",
      announcementId: created.id,
      announcementTitle: "Schedule Update"
    });

    await service.updateAnnouncement(
      "club_1",
      created.id,
      { userId: "user_owner", role: "USER" },
      { title: "Updated Schedule", isPinned: true }
    );
    expect(notifications.emitMany).toHaveBeenCalledTimes(1);
  });

  it("enforces max 3 pinned announcements and auto-unpins on archive", async () => {
    const { service } = createInMemoryAnnouncementsHarness();

    const pinnedIds: string[] = [];
    for (let i = 1; i <= 3; i += 1) {
      const item = await service.createAnnouncement(
        "club_1",
        { userId: "user_owner", role: "USER" },
        {
          title: `Pinned ${i}`,
          content: `Content ${i}`,
          isPinned: true,
          notifyMembers: false
        }
      );
      pinnedIds.push(item.id);
    }

    await expect(
      service.createAnnouncement(
        "club_1",
        { userId: "user_owner", role: "USER" },
        {
          title: "Pinned 4",
          content: "Overflow",
          isPinned: true,
          notifyMembers: false
        }
      )
    ).rejects.toBeInstanceOf(ClubAnnouncementPinLimitError);

    // Archiving one pinned announcement auto-unpins it, freeing a slot
    const archived = await service.updateAnnouncement(
      "club_1",
      pinnedIds[0]!,
      { userId: "user_owner", role: "USER" },
      { status: "ARCHIVED" }
    );
    expect(archived.status).toBe("ARCHIVED");
    expect(archived.isPinned).toBe(false);

    const fourth = await service.createAnnouncement(
      "club_1",
      { userId: "user_owner", role: "USER" },
      {
        title: "Pinned 4 Allowed Now",
        content: "Fits within limit 3",
        isPinned: true,
        notifyMembers: false
      }
    );
    expect(fourth.isPinned).toBe(true);
  });

  it("enforces daily rate limit of 10 announcements per rolling 24h", async () => {
    const { service } = createInMemoryAnnouncementsHarness();

    for (let i = 0; i < 10; i += 1) {
      await service.createAnnouncement(
        "club_1",
        { userId: "user_owner", role: "USER" },
        {
          title: `Post ${i}`,
          content: "Body",
          notifyMembers: false
        }
      );
    }

    await expect(
      service.createAnnouncement(
        "club_1",
        { userId: "user_owner", role: "USER" },
        {
          title: "Post 11",
          content: "Too many today",
          notifyMembers: false
        }
      )
    ).rejects.toBeInstanceOf(ClubAnnouncementRateLimitError);
  });

  it("rejects non-managers on create/update/delete and deletes cleanly for managers", async () => {
    const { service } = createInMemoryAnnouncementsHarness({
      rolesByUserId: { user_member: "MEMBER", user_admin: "ADMIN" }
    });

    await expect(
      service.createAnnouncement(
        "club_1",
        { userId: "user_member", role: "USER" },
        { title: "Nope", content: "Not allowed" }
      )
    ).rejects.toBeInstanceOf(UnauthorizedClubActionError);

    const post = await service.createAnnouncement(
      "club_1",
      { userId: "user_owner", role: "USER" },
      { title: "Admin Editable", content: "Initial", notifyMembers: false }
    );

    const deleted = await service.deleteAnnouncement("club_1", post.id, {
      userId: "user_admin",
      role: "USER"
    });
    expect(deleted).toEqual({ deleted: true, announcementId: post.id });

    await expect(
      service.deleteAnnouncement("club_1", post.id, {
        userId: "user_owner",
        role: "USER"
      })
    ).rejects.toBeInstanceOf(ClubAnnouncementNotFoundError);

    await expect(
      service.listClubAnnouncements("missing-club", {}, {})
    ).rejects.toBeInstanceOf(ClubNotFoundError);
  });
});
