import type { PrismaClient, Prisma } from "@prisma/client";
import {
  ClubMemberStatus as PrismaClubMemberStatus,
  ClubStatus as PrismaClubStatus,
  ProfileStatus as PrismaProfileStatus,
  ProfileVisibility as PrismaProfileVisibility
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import type {
  CreateProfileRepositoryInput,
  FollowListItem,
  FollowListResponse,
  OwnProfile,
  ProfileRatingInput,
  ProfileResultInput,
  ProfilesRepository,
  ProfileUserRecord,
  PublicProfileDirectoryItem,
  PublicProfileWithOwner,
  SearchPublicProfilesQuery,
  SearchPublicProfilesResponse,
  UpdateProfileRepositoryInput
} from "./profiles.types.js";

export const isProfileCardComplete = (profile: {
  username: string;
  country: string;
  gripStyle: string | null;
  dominantHand: string | null;
  playStyle: string | null;
  category: string | null;
  hasNoRating: boolean;
  ratings: Array<unknown>;
}): boolean =>
  Boolean(
    profile.username.trim() &&
      profile.country.trim() &&
      profile.gripStyle &&
      profile.dominantHand &&
      profile.playStyle &&
      profile.category?.trim() &&
      (profile.hasNoRating || profile.ratings.length > 0)
  );

const userSummarySelect = {
  firstName: true,
  lastName: true,
  fullName: true,
  avatarUrl: true
} satisfies Prisma.UserSelect;

const userWithCountsSelect = {
  ...userSummarySelect,
  _count: {
    select: {
      followers: true,
      following: true
    }
  }
} satisfies Prisma.UserSelect;

const ratingSelect = {
  id: true,
  system: true,
  customSystemName: true,
  points: true
} satisfies Prisma.ProfileRatingSelect;

const resultSelect = {
  id: true,
  placement: true,
  tournamentName: true,
  category: true,
  year: true,
  count: true
} satisfies Prisma.ProfileResultSelect;

const ownProfileSelect = {
  id: true,
  userId: true,
  username: true,
  city: true,
  state: true,
  country: true,
  instagramUrl: true,
  description: true,
  preferredLocale: true,
  status: true,
  visibility: true,
  gripStyle: true,
  dominantHand: true,
  playStyle: true,
  category: true,
  hasNoRating: true,
  autoImportTournamentResults: true,
  showClubsOnProfile: true,
  completionRewardGrantedAt: true,
  createdAt: true,
  updatedAt: true,
  user: { select: userWithCountsSelect },
  ratings: {
    orderBy: [{ createdAt: "asc" }],
    select: ratingSelect
  },
  bestResults: {
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    select: resultSelect
  }
} satisfies Prisma.ProfileSelect;

const publicProfileSelect = {
  userId: true,
  username: true,
  city: true,
  state: true,
  country: true,
  instagramUrl: true,
  description: true,
  visibility: true,
  gripStyle: true,
  dominantHand: true,
  playStyle: true,
  category: true,
  hasNoRating: true,
  autoImportTournamentResults: true,
  showClubsOnProfile: true,
  createdAt: true,
  updatedAt: true,
  user: { select: userWithCountsSelect },
  ratings: {
    orderBy: [{ createdAt: "asc" }],
    select: ratingSelect
  },
  bestResults: {
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    select: resultSelect
  }
} satisfies Prisma.ProfileSelect;

const directoryProfileSelect = {
  username: true,
  city: true,
  state: true,
  country: true,
  gripStyle: true,
  dominantHand: true,
  playStyle: true,
  category: true,
  hasNoRating: true,
  user: { select: userSummarySelect },
  ratings: {
    orderBy: [{ createdAt: "asc" }],
    select: ratingSelect
  },
  bestResults: {
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    take: 1,
    select: resultSelect
  }
} satisfies Prisma.ProfileSelect;

const resolveDisplayFullName = (user?: {
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
} | null): string | null => {
  if (!user) return null;
  const full = user.fullName?.trim();
  if (full) return full;
  const combined = [user.firstName?.trim(), user.lastName?.trim()]
    .filter(Boolean)
    .join(" ")
    .trim();
  return combined || null;
};

const toOwnProfile = (
  record: Prisma.ProfileGetPayload<{ select: typeof ownProfileSelect }>
): OwnProfile => {
  const ratings = record.ratings ?? [];
  const bestResults = record.bestResults ?? [];
  const base = {
    userId: record.userId,
    username: record.username,
    fullName: resolveDisplayFullName(record.user),
    avatarUrl: record.user?.avatarUrl ?? null,
    city: record.city,
    state: record.state,
    country: record.country,
    instagramUrl: record.instagramUrl,
    description: record.description,
    preferredLocale: record.preferredLocale,
    status: record.status,
    visibility: record.visibility ?? "PUBLIC",
    gripStyle: record.gripStyle ?? null,
    dominantHand: record.dominantHand ?? null,
    playStyle: record.playStyle ?? null,
    category: record.category ?? null,
    hasNoRating: record.hasNoRating ?? false,
    autoImportTournamentResults: record.autoImportTournamentResults ?? true,
    showClubsOnProfile: record.showClubsOnProfile ?? true,
    ratings,
    bestResults,
    completionRewardGrantedAt: record.completionRewardGrantedAt ?? null,
    followersCount: record.user?._count?.followers ?? 0,
    followingCount: record.user?._count?.following ?? 0,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };

  return {
    ...base,
    isPlayerCardComplete: isProfileCardComplete(base)
  };
};

const toPublicProfileWithOwner = (
  record: Prisma.ProfileGetPayload<{ select: typeof publicProfileSelect }>
): PublicProfileWithOwner => ({
  userId: record.userId,
  username: record.username,
  fullName: resolveDisplayFullName(record.user),
  avatarUrl: record.user?.avatarUrl ?? null,
  city: record.city,
  state: record.state,
  country: record.country,
  instagramUrl: record.instagramUrl,
  description: record.description,
  visibility: record.visibility ?? "PUBLIC",
  gripStyle: record.gripStyle ?? null,
  dominantHand: record.dominantHand ?? null,
  playStyle: record.playStyle ?? null,
  category: record.category ?? null,
  hasNoRating: record.hasNoRating ?? false,
  autoImportTournamentResults: record.autoImportTournamentResults ?? true,
  showClubsOnProfile: record.showClubsOnProfile ?? true,
  ratings: record.ratings ?? [],
  bestResults: record.bestResults ?? [],
  followersCount: record.user?._count?.followers ?? 0,
  followingCount: record.user?._count?.following ?? 0,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toDirectoryItem = (
  record: Prisma.ProfileGetPayload<{ select: typeof directoryProfileSelect }>
): PublicProfileDirectoryItem => ({
  username: record.username,
  fullName: resolveDisplayFullName(record.user),
  avatarUrl: record.user?.avatarUrl ?? null,
  city: record.city,
  state: record.state,
  country: record.country,
  gripStyle: record.gripStyle ?? null,
  dominantHand: record.dominantHand ?? null,
  playStyle: record.playStyle ?? null,
  category: record.category ?? null,
  hasNoRating: record.hasNoRating ?? false,
  ratings: record.ratings ?? [],
  topResult: record.bestResults?.[0] ?? null
});

const normalizeRatingsCreate = (
  ratings: ProfileRatingInput[] | undefined
) =>
  (ratings ?? []).map((item) => ({
    system: item.system,
    customSystemName:
      item.system === "OTHER" ? item.customSystemName?.trim() || null : null,
    points: item.points
  }));

const normalizeResultsCreate = (
  results: ProfileResultInput[] | undefined
) =>
  (results ?? []).map((item) => ({
    placement: item.placement,
    tournamentName: item.tournamentName.trim(),
    category: item.category?.trim() || null,
    year: item.year,
    count: item.count
  }));

const buildProfileUpdateData = (
  input: UpdateProfileRepositoryInput
): Prisma.ProfileUpdateInput => {
  const data: Prisma.ProfileUpdateInput = {};

  if (input.username !== undefined) data.username = input.username;
  if (input.city !== undefined) data.city = input.city;
  if (input.state !== undefined) data.state = input.state;
  if (input.country !== undefined) data.country = input.country;
  if (input.instagramUrl !== undefined) data.instagramUrl = input.instagramUrl;
  if (input.description !== undefined) data.description = input.description;
  if (input.preferredLocale !== undefined) data.preferredLocale = input.preferredLocale;
  if (input.status !== undefined) data.status = input.status;
  if (input.visibility !== undefined) data.visibility = input.visibility;
  if (input.gripStyle !== undefined) data.gripStyle = input.gripStyle;
  if (input.dominantHand !== undefined) data.dominantHand = input.dominantHand;
  if (input.playStyle !== undefined) data.playStyle = input.playStyle;
  if (input.category !== undefined) data.category = input.category;
  if (input.hasNoRating !== undefined) data.hasNoRating = input.hasNoRating;
  if (input.autoImportTournamentResults !== undefined) {
    data.autoImportTournamentResults = input.autoImportTournamentResults;
  }
  if (input.showClubsOnProfile !== undefined) {
    data.showClubsOnProfile = input.showClubsOnProfile;
  }

  return data;
};

export class PrismaProfilesRepository implements ProfilesRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async findUserById(userId: string): Promise<ProfileUserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        profile: {
          select: {
            id: true
          }
        }
      }
    });

    if (!user) {
      return null;
    }

    return {
      userId: user.id,
      hasProfile: Boolean(user.profile)
    };
  }

  public async findOwnProfileByUserId(userId: string): Promise<OwnProfile | null> {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: ownProfileSelect
    });

    if (!profile) {
      return null;
    }

    return toOwnProfile(profile);
  }

  public async findProfileByUsername(username: string): Promise<OwnProfile | null> {
    const profile = await this.prisma.profile.findUnique({
      where: { username },
      select: ownProfileSelect
    });

    if (!profile) {
      return null;
    }

    return toOwnProfile(profile);
  }

  public async findPublicProfileWithOwnerByUsername(
    username: string
  ): Promise<PublicProfileWithOwner | null> {
    const profile = await this.prisma.profile.findFirst({
      where: {
        username,
        status: PrismaProfileStatus.ACTIVE
      },
      select: publicProfileSelect
    });

    if (!profile) {
      return null;
    }

    return toPublicProfileWithOwner(profile);
  }

  public async searchPublicProfiles(
    query: SearchPublicProfilesQuery,
    excludeUserId?: string
  ): Promise<SearchPublicProfilesResponse> {
    const searchTerm = query.q?.trim();
    const skip = (query.page - 1) * query.limit;

    const where: Prisma.ProfileWhereInput = {
      status: PrismaProfileStatus.ACTIVE,
      visibility: PrismaProfileVisibility.PUBLIC,
      ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
      ...(searchTerm
        ? {
            OR: [
              { username: { contains: searchTerm, mode: "insensitive" } },
              {
                user: {
                  fullName: { contains: searchTerm, mode: "insensitive" }
                }
              },
              {
                user: {
                  firstName: { contains: searchTerm, mode: "insensitive" }
                }
              },
              {
                user: {
                  lastName: { contains: searchTerm, mode: "insensitive" }
                }
              }
            ]
          }
        : {})
    };

    const [total, rows] = await Promise.all([
      this.prisma.profile.count({ where }),
      this.prisma.profile.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }],
        skip,
        take: query.limit,
        select: directoryProfileSelect
      })
    ]);

    return {
      items: rows.map(toDirectoryItem),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit)
      }
    };
  }

  public async isUsernameTaken(
    username: string
  ): Promise<{ taken: boolean; ownerUserId: string | null }> {
    const existing = await this.prisma.profile.findFirst({
      where: {
        username: {
          equals: username,
          mode: "insensitive"
        }
      },
      select: {
        userId: true
      }
    });

    return {
      taken: Boolean(existing),
      ownerUserId: existing?.userId ?? null
    };
  }

  public async areClubMates(userIdA: string, userIdB: string): Promise<boolean> {
    const sharedClub = await this.prisma.club.findFirst({
      where: {
        status: PrismaClubStatus.ACTIVE,
        AND: [
          {
            members: {
              some: {
                userId: userIdA,
                status: PrismaClubMemberStatus.ACTIVE
              }
            }
          },
          {
            members: {
              some: {
                userId: userIdB,
                status: PrismaClubMemberStatus.ACTIVE
              }
            }
          }
        ]
      },
      select: { id: true }
    });

    return Boolean(sharedClub);
  }

  public async createProfile(
    userId: string,
    input: CreateProfileRepositoryInput
  ): Promise<OwnProfile> {
    try {
      const ratingsCreate = input.hasNoRating
        ? []
        : normalizeRatingsCreate(input.ratings);
      const resultsCreate = normalizeResultsCreate(input.bestResults);

      const profile = await this.prisma.$transaction(async (tx) => {
        if (input.fullName !== undefined) {
          await tx.user.update({
            where: { id: userId },
            data:
              input.fullName === null
                ? { fullName: null, firstName: null, lastName: null }
                : { fullName: input.fullName }
          });
        }

        return tx.profile.create({
          data: {
            userId,
            username: input.username,
            city: input.city ?? null,
            state: input.state ?? null,
            country: input.country,
            instagramUrl: input.instagramUrl ?? null,
            description: input.description ?? null,
            preferredLocale: input.preferredLocale,
            status: input.status,
            visibility: input.visibility,
            gripStyle: input.gripStyle ?? null,
            dominantHand: input.dominantHand ?? null,
            playStyle: input.playStyle ?? null,
            category: input.category ?? null,
            hasNoRating: input.hasNoRating ?? false,
            autoImportTournamentResults: input.autoImportTournamentResults ?? true,
            showClubsOnProfile: input.showClubsOnProfile ?? true,
            ...(ratingsCreate.length > 0
              ? { ratings: { create: ratingsCreate } }
              : {}),
            ...(resultsCreate.length > 0
              ? { bestResults: { create: resultsCreate } }
              : {})
          },
          select: ownProfileSelect
        });
      });

      return toOwnProfile(profile);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async updateProfile(
    userId: string,
    input: UpdateProfileRepositoryInput
  ): Promise<OwnProfile> {
    try {
      const shouldReplaceRatings =
        input.ratings !== undefined || input.hasNoRating === true;
      const shouldReplaceResults = input.bestResults !== undefined;
      const shouldUpdateFullName = input.fullName !== undefined;

      if (!shouldReplaceRatings && !shouldReplaceResults && !shouldUpdateFullName) {
        const profile = await this.prisma.profile.update({
          where: { userId },
          data: buildProfileUpdateData(input),
          select: ownProfileSelect
        });

        return toOwnProfile(profile);
      }

      const profile = await this.prisma.$transaction(async (tx) => {
        if (shouldUpdateFullName) {
          await tx.user.update({
            where: { id: userId },
            data:
              input.fullName === null
                ? { fullName: null, firstName: null, lastName: null }
                : { fullName: input.fullName ?? null }
          });
        }

        const updated = await tx.profile.update({
          where: { userId },
          data: buildProfileUpdateData(input),
          select: { id: true }
        });

        if (shouldReplaceRatings) {
          await tx.profileRating.deleteMany({
            where: { profileId: updated.id }
          });

          const nextRatings = input.hasNoRating
            ? []
            : normalizeRatingsCreate(input.ratings);

          if (nextRatings.length > 0) {
            await tx.profileRating.createMany({
              data: nextRatings.map((item) => ({
                ...item,
                profileId: updated.id
              }))
            });
          }
        }

        if (shouldReplaceResults) {
          await tx.profileResult.deleteMany({
            where: { profileId: updated.id }
          });

          const nextResults = normalizeResultsCreate(input.bestResults);
          if (nextResults.length > 0) {
            await tx.profileResult.createMany({
              data: nextResults.map((item) => ({
                ...item,
                profileId: updated.id
              }))
            });
          }
        }

        return tx.profile.findUniqueOrThrow({
          where: { userId },
          select: ownProfileSelect
        });
      });

      return toOwnProfile(profile);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async markCompletionRewardGranted(
    userId: string,
    grantedAt: Date
  ): Promise<OwnProfile> {
    const profile = await this.prisma.profile.update({
      where: { userId },
      data: { completionRewardGrantedAt: grantedAt },
      select: ownProfileSelect
    });

    return toOwnProfile(profile);
  }

  public async isFollowingUser(
    followerId: string,
    followingId: string
  ): Promise<boolean> {
    const existing = await this.prisma.userFollow.findUnique({
      where: {
        followerId_followingId: { followerId, followingId }
      },
      select: { id: true }
    });

    return Boolean(existing);
  }

  public async getFollowCounts(
    userId: string
  ): Promise<{ followersCount: number; followingCount: number }> {
    const [followersCount, followingCount] = await Promise.all([
      this.prisma.userFollow.count({ where: { followingId: userId } }),
      this.prisma.userFollow.count({ where: { followerId: userId } })
    ]);

    return { followersCount, followingCount };
  }

  public async followUser(
    followerId: string,
    followingId: string
  ): Promise<{ followersCount: number; followingCount: number }> {
    try {
      await this.prisma.userFollow.upsert({
        where: {
          followerId_followingId: { followerId, followingId }
        },
        update: {},
        create: { followerId, followingId }
      });

      return this.getFollowCounts(followingId);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async unfollowUser(
    followerId: string,
    followingId: string
  ): Promise<{ followersCount: number; followingCount: number }> {
    await this.prisma.userFollow.deleteMany({
      where: { followerId, followingId }
    });

    return this.getFollowCounts(followingId);
  }

  private async mapFollowList(
    rows: Array<{
      createdAt: Date;
      user: {
        id: string;
        firstName: string | null;
        lastName: string | null;
        fullName: string | null;
        avatarUrl: string | null;
        profile: { username: string } | null;
      };
    }>,
    requesterUserId?: string
  ): Promise<FollowListResponse> {
    const validRows = rows.filter((row) => row.user.profile !== null);
    const userIds = validRows.map((row) => row.user.id);

    const followedSet = new Set<string>();
    if (requesterUserId && userIds.length > 0) {
      const matches = await this.prisma.userFollow.findMany({
        where: {
          followerId: requesterUserId,
          followingId: { in: userIds }
        },
        select: { followingId: true }
      });
      for (const match of matches) {
        followedSet.add(match.followingId);
      }
    }

    const items: FollowListItem[] = validRows.map((row) => ({
      username: row.user.profile!.username,
      fullName: resolveDisplayFullName(row.user),
      avatarUrl: row.user.avatarUrl ?? null,
      isFollowing: followedSet.has(row.user.id),
      isSelf: Boolean(requesterUserId && row.user.id === requesterUserId),
      followedAt: row.createdAt
    }));

    return {
      items,
      total: items.length
    };
  }

  public async listFollowers(
    targetUserId: string,
    requesterUserId?: string
  ): Promise<FollowListResponse> {
    const rows = await this.prisma.userFollow.findMany({
      where: {
        followingId: targetUserId,
        follower: { profile: { isNot: null } }
      },
      orderBy: [{ createdAt: "desc" }],
      select: {
        createdAt: true,
        follower: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            fullName: true,
            avatarUrl: true,
            profile: { select: { username: true } }
          }
        }
      }
    });

    return this.mapFollowList(
      rows.map((r) => ({ createdAt: r.createdAt, user: r.follower })),
      requesterUserId
    );
  }

  public async listFollowing(
    targetUserId: string,
    requesterUserId?: string
  ): Promise<FollowListResponse> {
    const rows = await this.prisma.userFollow.findMany({
      where: {
        followerId: targetUserId,
        following: { profile: { isNot: null } }
      },
      orderBy: [{ createdAt: "desc" }],
      select: {
        createdAt: true,
        following: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            fullName: true,
            avatarUrl: true,
            profile: { select: { username: true } }
          }
        }
      }
    });

    return this.mapFollowList(
      rows.map((r) => ({ createdAt: r.createdAt, user: r.following })),
      requesterUserId
    );
  }
}
