import type { NotificationsWriter } from "../notifications/notifications.types.js";

type AuthRole = "USER" | "PLATFORM_ADMIN";
import {
  ClubAnnouncementNotFoundError,
  ClubAnnouncementPinLimitError,
  ClubAnnouncementRateLimitError,
  MAX_DAILY_ANNOUNCEMENTS_PER_CLUB,
  MAX_PINNED_ANNOUNCEMENTS,
  type AnnouncementStatus,
  type AnnouncementVisibility,
  type ClubAnnouncementClubRecord,
  type ClubAnnouncementsRepository,
  type ClubAnnouncementView,
  type CreateClubAnnouncementInput,
  type DeleteClubAnnouncementResponse,
  type ListClubAnnouncementsFeedQuery,
  type ListClubAnnouncementsFeedResponse,
  type ListClubAnnouncementsQuery,
  type ListClubAnnouncementsResponse,
  type UpdateClubAnnouncementInput
} from "./clubs.announcements.types.js";
import {
  ClubNotFoundError,
  UnauthorizedClubActionError
} from "./clubs.types.js";

type RequesterContext = {
  userId?: string | undefined;
  role?: AuthRole | undefined;
};

const ROLLING_WINDOW_MS = 24 * 60 * 60 * 1000;

export class ClubAnnouncementsService {
  public constructor(
    private readonly repository: ClubAnnouncementsRepository,
    private readonly notifications?: NotificationsWriter
  ) {}

  public async listFeed(
    userId: string,
    query: ListClubAnnouncementsFeedQuery
  ): Promise<ListClubAnnouncementsFeedResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 5;
    const result = await this.repository.listFeedForUser({
      userId,
      page,
      limit
    });

    return {
      items: result.items,
      page,
      limit,
      total: result.total
    };
  }

  public async listClubAnnouncements(
    clubIdOrSlug: string,
    requester: RequesterContext,
    query: ListClubAnnouncementsQuery
  ): Promise<ListClubAnnouncementsResponse> {
    const club = await this.requireReadableClub(clubIdOrSlug, requester);
    const { isManager, isActiveMember } = await this.resolveAccess(
      club,
      requester
    );

    const requestedStatus = query.status ?? "PUBLISHED";
    if (!isManager && requestedStatus !== "PUBLISHED") {
      throw new UnauthorizedClubActionError({
        reason: "archived_announcements_manager_only"
      });
    }

    const statuses: AnnouncementStatus[] =
      requestedStatus === "ALL"
        ? ["PUBLISHED", "ARCHIVED"]
        : [requestedStatus];

    const visibilities: AnnouncementVisibility[] = isActiveMember
      ? ["MEMBERS_ONLY", "PUBLIC"]
      : ["PUBLIC"];

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const result = await this.repository.listByClub({
      clubId: club.id,
      statuses,
      visibilities,
      page,
      limit
    });

    return {
      items: result.items,
      page,
      limit,
      total: result.total,
      canManage: isManager,
      isActiveMember
    };
  }

  public async createAnnouncement(
    clubIdOrSlug: string,
    requester: { userId: string; role: AuthRole },
    input: CreateClubAnnouncementInput
  ): Promise<ClubAnnouncementView> {
    const club = await this.requireActiveClubForManager(
      clubIdOrSlug,
      requester
    );

    const since = new Date(Date.now() - ROLLING_WINDOW_MS);
    const recentCount = await this.repository.countCreatedSince(club.id, since);
    if (recentCount >= MAX_DAILY_ANNOUNCEMENTS_PER_CLUB) {
      throw new ClubAnnouncementRateLimitError(
        club.id,
        MAX_DAILY_ANNOUNCEMENTS_PER_CLUB
      );
    }

    const isPinned = input.isPinned ?? false;
    if (isPinned) {
      const pinnedCount = await this.repository.countPinnedPublished(club.id);
      if (pinnedCount >= MAX_PINNED_ANNOUNCEMENTS) {
        throw new ClubAnnouncementPinLimitError(
          club.id,
          MAX_PINNED_ANNOUNCEMENTS
        );
      }
    }

    const created = await this.repository.create({
      clubId: club.id,
      createdById: requester.userId,
      title: input.title.trim(),
      content: input.content.trim(),
      imageUrl: input.imageUrl ?? null,
      visibility: input.visibility ?? "MEMBERS_ONLY",
      isPinned
    });

    const shouldNotify = input.notifyMembers !== false;
    if (shouldNotify && this.notifications) {
      const activeMemberIds = await this.repository.listActiveMemberUserIds(
        club.id
      );
      const recipients = activeMemberIds.filter(
        (memberId) => memberId !== requester.userId
      );

      if (recipients.length > 0) {
        await this.notifications.emitMany(
          recipients.map((recipientUserId) => ({
            userId: recipientUserId,
            actorUserId: requester.userId,
            type: "CLUB_ANNOUNCEMENT" as const,
            actionStatus: "NONE" as const,
            entityType: "CLUB_ANNOUNCEMENT",
            entityId: created.id,
            dedupeKey: `club_announcement:${created.id}:${recipientUserId}`,
            payload: {
              clubId: club.id,
              clubSlug: club.slug,
              clubName: club.name,
              announcementId: created.id,
              announcementTitle: created.title
            }
          }))
        );
      }
    }

    return created;
  }

  public async updateAnnouncement(
    clubIdOrSlug: string,
    announcementId: string,
    requester: { userId: string; role: AuthRole },
    input: UpdateClubAnnouncementInput
  ): Promise<ClubAnnouncementView> {
    const club = await this.requireManageableClub(clubIdOrSlug, requester);
    const existing = await this.repository.findById(club.id, announcementId);
    if (!existing) {
      throw new ClubAnnouncementNotFoundError(announcementId);
    }

    const nextStatus = input.status ?? existing.status;
    // Archiving automatically unpins; unarchiving respects explicit isPinned or stays unpinned
    const nextIsPinned =
      nextStatus === "ARCHIVED" ? false : (input.isPinned ?? existing.isPinned);

    const becomesNewlyPinned =
      nextStatus === "PUBLISHED" &&
      nextIsPinned &&
      !(existing.status === "PUBLISHED" && existing.isPinned);

    if (becomesNewlyPinned) {
      const pinnedCount = await this.repository.countPinnedPublished(
        club.id,
        existing.id
      );
      if (pinnedCount >= MAX_PINNED_ANNOUNCEMENTS) {
        throw new ClubAnnouncementPinLimitError(
          club.id,
          MAX_PINNED_ANNOUNCEMENTS
        );
      }
    }

    return this.repository.update(existing.id, {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.content !== undefined ? { content: input.content.trim() } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.visibility !== undefined
        ? { visibility: input.visibility }
        : {}),
      ...(nextIsPinned !== existing.isPinned ? { isPinned: nextIsPinned } : {}),
      ...(input.status !== undefined ? { status: nextStatus } : {})
    });
  }

  public async deleteAnnouncement(
    clubIdOrSlug: string,
    announcementId: string,
    requester: { userId: string; role: AuthRole }
  ): Promise<DeleteClubAnnouncementResponse> {
    const club = await this.requireManageableClub(clubIdOrSlug, requester);
    const existing = await this.repository.findById(club.id, announcementId);
    if (!existing) {
      throw new ClubAnnouncementNotFoundError(announcementId);
    }

    await this.repository.delete(existing.id);

    return {
      deleted: true,
      announcementId: existing.id
    };
  }

  private async requireReadableClub(
    clubIdOrSlug: string,
    requester: RequesterContext
  ): Promise<ClubAnnouncementClubRecord> {
    const club = await this.repository.findClubForAnnouncements(clubIdOrSlug);
    if (!club) {
      throw new ClubNotFoundError(clubIdOrSlug);
    }

    const isOwnerOrAdmin =
      requester.role === "PLATFORM_ADMIN" ||
      (requester.userId !== undefined && club.ownerId === requester.userId);

    if (club.status !== "ACTIVE" && !isOwnerOrAdmin) {
      throw new ClubNotFoundError(clubIdOrSlug);
    }

    return club;
  }

  private async requireManageableClub(
    clubIdOrSlug: string,
    requester: { userId: string; role: AuthRole }
  ): Promise<ClubAnnouncementClubRecord> {
    const club = await this.repository.findClubForAnnouncements(clubIdOrSlug);
    if (!club) {
      throw new ClubNotFoundError(clubIdOrSlug);
    }

    const { isManager } = await this.resolveAccess(club, requester);
    if (!isManager) {
      throw new UnauthorizedClubActionError({ clubId: club.id });
    }

    return club;
  }

  private async requireActiveClubForManager(
    clubIdOrSlug: string,
    requester: { userId: string; role: AuthRole }
  ): Promise<ClubAnnouncementClubRecord> {
    const club = await this.requireManageableClub(clubIdOrSlug, requester);
    if (club.status !== "ACTIVE") {
      throw new UnauthorizedClubActionError({
        clubId: club.id,
        status: club.status
      });
    }
    return club;
  }

  private async resolveAccess(
    club: ClubAnnouncementClubRecord,
    requester: RequesterContext
  ): Promise<{ isManager: boolean; isActiveMember: boolean }> {
    if (!requester.userId) {
      return { isManager: false, isActiveMember: false };
    }

    if (
      requester.role === "PLATFORM_ADMIN" ||
      club.ownerId === requester.userId
    ) {
      return { isManager: true, isActiveMember: true };
    }

    const activeRole = await this.repository.findActiveMemberRole(
      club.id,
      requester.userId
    );
    if (!activeRole) {
      return { isManager: false, isActiveMember: false };
    }

    const isManager = activeRole === "OWNER" || activeRole === "ADMIN";
    return { isManager, isActiveMember: true };
  }
}
