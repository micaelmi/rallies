import {
  AnnouncementStatus as PrismaAnnouncementStatus,
  ClubMemberStatus as PrismaClubMemberStatus,
  ClubStatus as PrismaClubStatus,
  type AnnouncementVisibility as PrismaAnnouncementVisibility,
  type Prisma,
  type PrismaClient
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import type {
  AnnouncementStatus,
  AnnouncementVisibility,
  ClubAnnouncementClubRecord,
  ClubAnnouncementFeedItemView,
  ClubAnnouncementsRepository,
  ClubAnnouncementView
} from "./clubs.announcements.types.js";
import type { ClubMemberRole, ClubStatus } from "./clubs.types.js";

const authorUserSelect = {
  fullName: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  profile: {
    select: {
      username: true
    }
  }
} satisfies Prisma.UserSelect;

const announcementSelect = {
  id: true,
  clubId: true,
  createdById: true,
  title: true,
  content: true,
  imageUrl: true,
  visibility: true,
  isPinned: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  createdBy: {
    select: authorUserSelect
  }
} satisfies Prisma.ClubAnnouncementSelect;

const announcementFeedSelect = {
  ...announcementSelect,
  club: {
    select: {
      slug: true,
      name: true,
      logoUrl: true
    }
  }
} satisfies Prisma.ClubAnnouncementSelect;

type AnnouncementRecord = Prisma.ClubAnnouncementGetPayload<{
  select: typeof announcementSelect;
}>;

type AnnouncementFeedRecord = Prisma.ClubAnnouncementGetPayload<{
  select: typeof announcementFeedSelect;
}>;

const resolveDisplayName = (user: AnnouncementRecord["createdBy"]): string | null => {
  if (user.fullName && user.fullName.trim().length > 0) {
    return user.fullName.trim();
  }
  const combined = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  if (combined.length > 0) {
    return combined;
  }
  return user.profile?.username ?? null;
};

const mapAnnouncementView = (record: AnnouncementRecord): ClubAnnouncementView => ({
  id: record.id,
  clubId: record.clubId,
  createdById: record.createdById,
  title: record.title,
  content: record.content,
  imageUrl: record.imageUrl,
  visibility: record.visibility as AnnouncementVisibility,
  isPinned: record.isPinned,
  status: record.status as AnnouncementStatus,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
  author: {
    id: record.createdById,
    fullName: resolveDisplayName(record.createdBy),
    username: record.createdBy.profile?.username ?? null,
    avatarUrl: record.createdBy.avatarUrl ?? null
  }
});

const mapFeedItemView = (
  record: AnnouncementFeedRecord
): ClubAnnouncementFeedItemView => ({
  ...mapAnnouncementView(record),
  clubSlug: record.club.slug,
  clubName: record.club.name,
  clubLogoUrl: record.club.logoUrl ?? null
});

export class PrismaClubAnnouncementsRepository
  implements ClubAnnouncementsRepository
{
  public constructor(private readonly prisma: PrismaClient) {}

  public async findClubForAnnouncements(
    clubIdOrSlug: string
  ): Promise<ClubAnnouncementClubRecord | null> {
    try {
      const club = await this.prisma.club.findFirst({
        where: {
          OR: [{ id: clubIdOrSlug }, { slug: clubIdOrSlug }]
        },
        select: {
          id: true,
          slug: true,
          name: true,
          logoUrl: true,
          ownerId: true,
          status: true
        }
      });

      if (!club) {
        return null;
      }

      return {
        id: club.id,
        slug: club.slug,
        name: club.name,
        logoUrl: club.logoUrl ?? null,
        ownerId: club.ownerId,
        status: club.status as ClubStatus
      };
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async findActiveMemberRole(
    clubId: string,
    userId: string
  ): Promise<ClubMemberRole | null> {
    try {
      const member = await this.prisma.clubMember.findUnique({
        where: {
          clubId_userId: {
            clubId,
            userId
          }
        },
        select: {
          status: true,
          role: true
        }
      });

      if (!member || member.status !== PrismaClubMemberStatus.ACTIVE) {
        return null;
      }

      return member.role as ClubMemberRole;
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async listActiveMemberUserIds(clubId: string): Promise<string[]> {
    try {
      const rows = await this.prisma.clubMember.findMany({
        where: {
          clubId,
          status: PrismaClubMemberStatus.ACTIVE
        },
        select: {
          userId: true
        }
      });
      return rows.map((row) => row.userId);
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async countCreatedSince(clubId: string, since: Date): Promise<number> {
    try {
      return await this.prisma.clubAnnouncement.count({
        where: {
          clubId,
          createdAt: { gte: since }
        }
      });
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async countPinnedPublished(
    clubId: string,
    excludeId?: string
  ): Promise<number> {
    try {
      return await this.prisma.clubAnnouncement.count({
        where: {
          clubId,
          status: PrismaAnnouncementStatus.PUBLISHED,
          isPinned: true,
          ...(excludeId ? { id: { not: excludeId } } : {})
        }
      });
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async listByClub(input: {
    clubId: string;
    statuses: AnnouncementStatus[];
    visibilities: AnnouncementVisibility[];
    page: number;
    limit: number;
  }): Promise<{ items: ClubAnnouncementView[]; total: number }> {
    try {
      const where: Prisma.ClubAnnouncementWhereInput = {
        clubId: input.clubId,
        status: {
          in: input.statuses.map(
            (s) => s as unknown as PrismaAnnouncementStatus
          )
        },
        visibility: {
          in: input.visibilities.map(
            (v) => v as unknown as PrismaAnnouncementVisibility
          )
        }
      };

      const skip = (input.page - 1) * input.limit;

      const [rows, total] = await this.prisma.$transaction([
        this.prisma.clubAnnouncement.findMany({
          where,
          orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
          skip,
          take: input.limit,
          select: announcementSelect
        }),
        this.prisma.clubAnnouncement.count({ where })
      ]);

      return {
        items: rows.map(mapAnnouncementView),
        total
      };
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async listFeedForUser(input: {
    userId: string;
    page: number;
    limit: number;
  }): Promise<{ items: ClubAnnouncementFeedItemView[]; total: number }> {
    try {
      const where: Prisma.ClubAnnouncementWhereInput = {
        status: PrismaAnnouncementStatus.PUBLISHED,
        club: {
          status: PrismaClubStatus.ACTIVE,
          OR: [
            { ownerId: input.userId },
            {
              members: {
                some: {
                  userId: input.userId,
                  status: PrismaClubMemberStatus.ACTIVE
                }
              }
            }
          ]
        }
      };

      const skip = (input.page - 1) * input.limit;

      const [rows, total] = await this.prisma.$transaction([
        this.prisma.clubAnnouncement.findMany({
          where,
          orderBy: [{ createdAt: "desc" }],
          skip,
          take: input.limit,
          select: announcementFeedSelect
        }),
        this.prisma.clubAnnouncement.count({ where })
      ]);

      return {
        items: rows.map(mapFeedItemView),
        total
      };
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async findById(
    clubId: string,
    announcementId: string
  ): Promise<ClubAnnouncementView | null> {
    try {
      const row = await this.prisma.clubAnnouncement.findFirst({
        where: {
          id: announcementId,
          clubId
        },
        select: announcementSelect
      });

      return row ? mapAnnouncementView(row) : null;
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async create(input: {
    clubId: string;
    createdById: string;
    title: string;
    content: string;
    imageUrl: string | null;
    visibility: AnnouncementVisibility;
    isPinned: boolean;
  }): Promise<ClubAnnouncementView> {
    try {
      const created = await this.prisma.clubAnnouncement.create({
        data: {
          clubId: input.clubId,
          createdById: input.createdById,
          title: input.title,
          content: input.content,
          imageUrl: input.imageUrl,
          visibility: input.visibility as unknown as PrismaAnnouncementVisibility,
          isPinned: input.isPinned,
          status: PrismaAnnouncementStatus.PUBLISHED
        },
        select: announcementSelect
      });

      return mapAnnouncementView(created);
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async update(
    announcementId: string,
    data: {
      title?: string | undefined;
      content?: string | undefined;
      imageUrl?: string | null | undefined;
      visibility?: AnnouncementVisibility | undefined;
      isPinned?: boolean | undefined;
      status?: AnnouncementStatus | undefined;
    }
  ): Promise<ClubAnnouncementView> {
    try {
      const updated = await this.prisma.clubAnnouncement.update({
        where: { id: announcementId },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.content !== undefined ? { content: data.content } : {}),
          ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl } : {}),
          ...(data.visibility !== undefined
            ? {
                visibility:
                  data.visibility as unknown as PrismaAnnouncementVisibility
              }
            : {}),
          ...(data.isPinned !== undefined ? { isPinned: data.isPinned } : {}),
          ...(data.status !== undefined
            ? {
                status: data.status as unknown as PrismaAnnouncementStatus
              }
            : {})
        },
        select: announcementSelect
      });

      return mapAnnouncementView(updated);
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  public async delete(announcementId: string): Promise<void> {
    try {
      await this.prisma.clubAnnouncement.delete({
        where: { id: announcementId }
      });
    } catch (error) {
      throw mapPrismaError(error);
    }
  }
}
