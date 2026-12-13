import { AppError } from "../../shared/errors/app-error.js";
import type { ClubMemberRole, ClubStatus } from "./clubs.types.js";

export const ANNOUNCEMENT_STATUSES = ["PUBLISHED", "ARCHIVED"] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

export const ANNOUNCEMENT_VISIBILITIES = ["MEMBERS_ONLY", "PUBLIC"] as const;
export type AnnouncementVisibility = (typeof ANNOUNCEMENT_VISIBILITIES)[number];

export const ANNOUNCEMENT_FILTER_STATUSES = [
  "PUBLISHED",
  "ARCHIVED",
  "ALL"
] as const;
export type AnnouncementFilterStatus =
  (typeof ANNOUNCEMENT_FILTER_STATUSES)[number];

export const MAX_PINNED_ANNOUNCEMENTS = 3;
export const MAX_DAILY_ANNOUNCEMENTS_PER_CLUB = 10;

export class ClubAnnouncementNotFoundError extends AppError {
  public constructor(announcementId: string) {
    super({
      code: "CLUB_ANNOUNCEMENT_NOT_FOUND",
      messageKey: "errors.clubs.announcement_not_found",
      statusCode: 404,
      details: { announcementId }
    });
    this.name = "ClubAnnouncementNotFoundError";
  }
}

export class ClubAnnouncementPinLimitError extends AppError {
  public constructor(clubId: string, maxPinned = MAX_PINNED_ANNOUNCEMENTS) {
    super({
      code: "CLUB_ANNOUNCEMENT_PIN_LIMIT_REACHED",
      messageKey: "errors.clubs.announcement_pin_limit",
      statusCode: 409,
      details: { clubId, maxPinned }
    });
    this.name = "ClubAnnouncementPinLimitError";
  }
}

export class ClubAnnouncementRateLimitError extends AppError {
  public constructor(
    clubId: string,
    maxPerDay = MAX_DAILY_ANNOUNCEMENTS_PER_CLUB
  ) {
    super({
      code: "CLUB_ANNOUNCEMENT_RATE_LIMIT_EXCEEDED",
      messageKey: "errors.clubs.announcement_rate_limit",
      statusCode: 429,
      details: { clubId, maxPerDay }
    });
    this.name = "ClubAnnouncementRateLimitError";
  }
}

export type AnnouncementAuthorView = {
  id: string;
  fullName: string | null;
  username: string | null;
  avatarUrl: string | null;
};

export type ClubAnnouncementView = {
  id: string;
  clubId: string;
  createdById: string;
  title: string;
  content: string;
  imageUrl: string | null;
  visibility: AnnouncementVisibility;
  isPinned: boolean;
  status: AnnouncementStatus;
  createdAt: Date;
  updatedAt: Date;
  author: AnnouncementAuthorView;
};

export type ClubAnnouncementFeedItemView = ClubAnnouncementView & {
  clubSlug: string;
  clubName: string;
  clubLogoUrl: string | null;
};

export type ListClubAnnouncementsQuery = {
  page?: number | undefined;
  limit?: number | undefined;
  status?: AnnouncementFilterStatus | undefined;
};

export type ListClubAnnouncementsFeedQuery = {
  page?: number | undefined;
  limit?: number | undefined;
};

export type ListClubAnnouncementsResponse = {
  items: ClubAnnouncementView[];
  page: number;
  limit: number;
  total: number;
  canManage: boolean;
  isActiveMember: boolean;
};

export type ListClubAnnouncementsFeedResponse = {
  items: ClubAnnouncementFeedItemView[];
  page: number;
  limit: number;
  total: number;
};

export type CreateClubAnnouncementInput = {
  title: string;
  content: string;
  visibility?: AnnouncementVisibility | undefined;
  imageUrl?: string | null | undefined;
  isPinned?: boolean | undefined;
  notifyMembers?: boolean | undefined;
};

export type UpdateClubAnnouncementInput = {
  title?: string | undefined;
  content?: string | undefined;
  visibility?: AnnouncementVisibility | undefined;
  imageUrl?: string | null | undefined;
  isPinned?: boolean | undefined;
  status?: AnnouncementStatus | undefined;
};

export type DeleteClubAnnouncementResponse = {
  deleted: true;
  announcementId: string;
};

export type ClubAnnouncementClubRecord = {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  ownerId: string;
  status: ClubStatus;
};

export interface ClubAnnouncementsRepository {
  findClubForAnnouncements(
    clubIdOrSlug: string
  ): Promise<ClubAnnouncementClubRecord | null>;
  findActiveMemberRole(
    clubId: string,
    userId: string
  ): Promise<ClubMemberRole | null>;
  listActiveMemberUserIds(clubId: string): Promise<string[]>;
  countCreatedSince(clubId: string, since: Date): Promise<number>;
  countPinnedPublished(clubId: string, excludeId?: string): Promise<number>;
  listByClub(input: {
    clubId: string;
    statuses: AnnouncementStatus[];
    visibilities: AnnouncementVisibility[];
    page: number;
    limit: number;
  }): Promise<{ items: ClubAnnouncementView[]; total: number }>;
  listFeedForUser(input: {
    userId: string;
    page: number;
    limit: number;
  }): Promise<{ items: ClubAnnouncementFeedItemView[]; total: number }>;
  findById(
    clubId: string,
    announcementId: string
  ): Promise<ClubAnnouncementView | null>;
  create(input: {
    clubId: string;
    createdById: string;
    title: string;
    content: string;
    imageUrl: string | null;
    visibility: AnnouncementVisibility;
    isPinned: boolean;
  }): Promise<ClubAnnouncementView>;
  update(
    announcementId: string,
    data: {
      title?: string | undefined;
      content?: string | undefined;
      imageUrl?: string | null | undefined;
      visibility?: AnnouncementVisibility | undefined;
      isPinned?: boolean | undefined;
      status?: AnnouncementStatus | undefined;
    }
  ): Promise<ClubAnnouncementView>;
  delete(announcementId: string): Promise<void>;
}
