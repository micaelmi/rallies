import {
  ClubMemberRole as PrismaClubMemberRole,
  ClubMemberStatus as PrismaClubMemberStatus,
  ClubStatus as PrismaClubStatus,
  type ClubTier as PrismaClubTier,
  type Prisma,
  type PrismaClient
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import type {
  ClubDetailResponse,
  ClubMemberRole,
  ClubMemberStatus,
  ClubMemberView,
  ClubsRepository,
  ClubSummary,
  ClubTier,
  CreateClubPersistenceInput,
  DueRenewalClubRecord,
  MyClubMembershipSummary,
  PlanTransitionParams,
  ProfileClubMembershipView,
  SearchClubsFilters,
  SearchClubsResponse,
  UpdateClubPersistenceInput
} from "./clubs.types.js";

const memberSelect = {
  id: true,
  clubId: true,
  userId: true,
  role: true,
  status: true,
  showOnProfile: true,
  joinedAt: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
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
} satisfies Prisma.ClubMemberSelect;

const clubSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  logoUrl: true,
  backgroundImageUrl: true,
  backgroundColorHex: true,
  email: true,
  phone: true,
  instagramUrl: true,
  otherContacts: true,
  pricesDescription: true,
  trainingTimes: true,
  country: true,
  cep: true,
  state: true,
  city: true,
  address: true,
  addressComplement: true,
  mapsUrl: true,
  maxMembers: true,
  tier: true,
  pendingTier: true,
  monthlyCoinCost: true,
  lastBilledAt: true,
  nextBillingAt: true,
  ownerId: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  members: {
    where: {
      status: { not: PrismaClubMemberStatus.REMOVED }
    },
    orderBy: [{ createdAt: "asc" }],
    select: memberSelect
  }
} satisfies Prisma.ClubSelect;

const clubSummarySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  logoUrl: true,
  backgroundImageUrl: true,
  backgroundColorHex: true,
  country: true,
  state: true,
  city: true,
  address: true,
  ownerId: true,
  status: true,
  tier: true,
  pendingTier: true,
  maxMembers: true,
  monthlyCoinCost: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      members: {
        where: { status: PrismaClubMemberStatus.ACTIVE }
      }
    }
  }
} satisfies Prisma.ClubSelect;

const resolveUserFullName = (user?: {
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

const toMemberView = (
  record: Prisma.ClubMemberGetPayload<{ select: typeof memberSelect }>
): ClubMemberView => ({
  id: record.id,
  clubId: record.clubId,
  userId: record.userId,
  username: record.user?.profile?.username ?? null,
  fullName: resolveUserFullName(record.user),
  avatarUrl: record.user?.avatarUrl ?? null,
  role: record.role,
  status: record.status,
  showOnProfile: record.showOnProfile ?? true,
  joinedAt: record.joinedAt,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const toClubDetail = (
  record: Prisma.ClubGetPayload<{ select: typeof clubSelect }>
): ClubDetailResponse => {
  const members = record.members.map(toMemberView);
  const memberCount = members.filter((m) => m.status === "ACTIVE").length;

  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    description: record.description,
    logoUrl: record.logoUrl ?? null,
    backgroundImageUrl: record.backgroundImageUrl ?? null,
    backgroundColorHex: record.backgroundColorHex ?? null,
    email: record.email,
    phone: record.phone,
    instagramUrl: record.instagramUrl,
    otherContacts: record.otherContacts ?? null,
    pricesDescription: record.pricesDescription ?? null,
    trainingTimes: record.trainingTimes ?? null,
    country: record.country,
    cep: record.cep ?? null,
    state: record.state,
    city: record.city,
    address: record.address,
    addressComplement: record.addressComplement ?? null,
    mapsUrl: record.mapsUrl,
    maxMembers: record.maxMembers,
    tier: (record.tier ?? "FREE") as ClubTier,
    pendingTier: (record.pendingTier ?? null) as ClubTier | null,
    monthlyCoinCost: record.monthlyCoinCost ?? 0,
    lastBilledAt: record.lastBilledAt ?? null,
    nextBillingAt: record.nextBillingAt ?? null,
    ownerId: record.ownerId,
    status: record.status,
    memberCount,
    members,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
};

const toClubSummary = (
  record: Prisma.ClubGetPayload<{ select: typeof clubSummarySelect }>
): ClubSummary => ({
  id: record.id,
  name: record.name,
  slug: record.slug,
  description: record.description,
  logoUrl: record.logoUrl ?? null,
  backgroundImageUrl: record.backgroundImageUrl ?? null,
  backgroundColorHex: record.backgroundColorHex ?? null,
  country: record.country,
  state: record.state,
  city: record.city,
  address: record.address,
  ownerId: record.ownerId,
  status: record.status,
  tier: (record.tier ?? "FREE") as ClubTier,
  pendingTier: (record.pendingTier ?? null) as ClubTier | null,
  maxMembers: record.maxMembers ?? null,
  monthlyCoinCost: record.monthlyCoinCost ?? 0,
  memberCount: record._count.members,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
});

const buildClubUpdateData = (
  data: UpdateClubPersistenceInput
): Prisma.ClubUpdateInput => {
  const updateData: Prisma.ClubUpdateInput = {};

  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.logoUrl !== undefined) updateData.logoUrl = data.logoUrl;
  if (data.backgroundImageUrl !== undefined) {
    updateData.backgroundImageUrl = data.backgroundImageUrl;
  }
  if (data.backgroundColorHex !== undefined) {
    updateData.backgroundColorHex = data.backgroundColorHex;
  }
  if (data.email !== undefined) updateData.email = data.email;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.instagramUrl !== undefined) {
    updateData.instagramUrl = data.instagramUrl;
  }
  if (data.otherContacts !== undefined) {
    updateData.otherContacts = data.otherContacts;
  }
  if (data.pricesDescription !== undefined) {
    updateData.pricesDescription = data.pricesDescription;
  }
  if (data.trainingTimes !== undefined) {
    updateData.trainingTimes = data.trainingTimes;
  }
  if (data.country !== undefined) updateData.country = data.country;
  if (data.cep !== undefined) updateData.cep = data.cep;
  if (data.state !== undefined) updateData.state = data.state;
  if (data.city !== undefined) updateData.city = data.city;
  if (data.address !== undefined) updateData.address = data.address;
  if (data.addressComplement !== undefined) {
    updateData.addressComplement = data.addressComplement;
  }
  if (data.mapsUrl !== undefined) updateData.mapsUrl = data.mapsUrl;
  if (data.maxMembers !== undefined) updateData.maxMembers = data.maxMembers;
  if (data.tier !== undefined) updateData.tier = data.tier as PrismaClubTier;
  if (data.pendingTier !== undefined) {
    updateData.pendingTier = data.pendingTier as PrismaClubTier | null;
  }
  if (data.monthlyCoinCost !== undefined) {
    updateData.monthlyCoinCost = data.monthlyCoinCost;
  }
  if (data.lastBilledAt !== undefined) {
    updateData.lastBilledAt = data.lastBilledAt;
  }
  if (data.nextBillingAt !== undefined) {
    updateData.nextBillingAt = data.nextBillingAt;
  }
  if (data.billingCycleKey !== undefined) {
    updateData.billingCycleKey = data.billingCycleKey;
  }
  if (data.status !== undefined) {
    updateData.status = data.status as PrismaClubStatus;
  }

  return updateData;
};

export class PrismaClubsRepository implements ClubsRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async createClub(
    ownerId: string,
    data: CreateClubPersistenceInput
  ): Promise<ClubDetailResponse> {
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const club = await tx.club.create({
          data: {
            name: data.name,
            slug: data.slug,
            description: data.description,
            logoUrl: data.logoUrl ?? null,
            backgroundImageUrl: data.backgroundImageUrl ?? null,
            backgroundColorHex: data.backgroundColorHex ?? null,
            email: data.email,
            phone: data.phone ?? null,
            instagramUrl: data.instagramUrl ?? null,
            otherContacts: data.otherContacts ?? null,
            pricesDescription: data.pricesDescription ?? null,
            trainingTimes: data.trainingTimes ?? null,
            country: data.country,
            cep: data.cep ?? null,
            state: data.state ?? null,
            city: data.city ?? null,
            address: data.address,
            addressComplement: data.addressComplement ?? null,
            mapsUrl: data.mapsUrl ?? null,
            maxMembers: data.maxMembers,
            tier: data.tier as PrismaClubTier,
            monthlyCoinCost: data.monthlyCoinCost,
            lastBilledAt: data.lastBilledAt,
            nextBillingAt: data.nextBillingAt,
            billingCycleKey: data.billingCycleKey,
            ownerId,
            status: PrismaClubStatus.ACTIVE,
            members: {
              create: {
                userId: ownerId,
                role: PrismaClubMemberRole.OWNER,
                status: PrismaClubMemberStatus.ACTIVE,
                joinedAt: new Date()
              }
            }
          },
          select: clubSelect
        });

        return club;
      });

      return toClubDetail(created);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async findClubById(
    clubId: string
  ): Promise<ClubDetailResponse | null> {
    const club = await this.prisma.club.findFirst({
      where: {
        OR: [{ id: clubId }, { slug: clubId }]
      },
      select: clubSelect
    });

    return club ? toClubDetail(club) : null;
  }

  public async listOwnedClubs(ownerId: string): Promise<ClubDetailResponse[]> {
    const clubs = await this.prisma.club.findMany({
      where: { ownerId },
      orderBy: [{ updatedAt: "desc" }],
      select: clubSelect
    });

    return clubs.map(toClubDetail);
  }

  public async searchClubs(
    filters: SearchClubsFilters
  ): Promise<SearchClubsResponse> {
    const where: Prisma.ClubWhereInput = {
      status: PrismaClubStatus.ACTIVE,
      ...(filters.name
        ? {
            name: {
              contains: filters.name,
              mode: "insensitive"
            }
          }
        : {}),
      ...(filters.location
        ? {
            OR: [
              { city: { contains: filters.location, mode: "insensitive" } },
              { state: { contains: filters.location, mode: "insensitive" } },
              { country: { contains: filters.location, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const skip = (filters.page - 1) * filters.limit;

    const [rows, total] = await Promise.all([
      this.prisma.club.findMany({
        where,
        orderBy: [{ tier: "desc" }, { createdAt: "desc" }],
        skip,
        take: filters.limit,
        select: clubSummarySelect
      }),
      this.prisma.club.count({ where })
    ]);

    return {
      items: rows.map(toClubSummary),
      page: filters.page,
      limit: filters.limit,
      total
    };
  }

  public async getClubMember(
    clubId: string,
    userId: string
  ): Promise<ClubMemberView | null> {
    const member = await this.prisma.clubMember.findUnique({
      where: {
        clubId_userId: { clubId, userId }
      },
      select: memberSelect
    });

    return member ? toMemberView(member) : null;
  }

  public async upsertClubMember(
    clubId: string,
    userId: string,
    status: ClubMemberStatus,
    role: ClubMemberRole,
    joinedAt: Date | null
  ): Promise<ClubMemberView> {
    try {
      const member = await this.prisma.clubMember.upsert({
        where: {
          clubId_userId: { clubId, userId }
        },
        update: {
          status: status as PrismaClubMemberStatus,
          role: role as PrismaClubMemberRole,
          joinedAt
        },
        create: {
          clubId,
          userId,
          status: status as PrismaClubMemberStatus,
          role: role as PrismaClubMemberRole,
          joinedAt
        },
        select: memberSelect
      });

      return toMemberView(member);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async updateMemberStatus(
    clubId: string,
    userId: string,
    status: ClubMemberStatus,
    role: ClubMemberRole,
    joinedAt: Date | null
  ): Promise<ClubMemberView> {
    try {
      const member = await this.prisma.clubMember.update({
        where: {
          clubId_userId: { clubId, userId }
        },
        data: {
          status: status as PrismaClubMemberStatus,
          role: role as PrismaClubMemberRole,
          joinedAt
        },
        select: memberSelect
      });

      return toMemberView(member);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async updateClub(
    clubId: string,
    data: UpdateClubPersistenceInput
  ): Promise<ClubDetailResponse> {
    try {
      const updated = await this.prisma.club.update({
        where: { id: clubId },
        data: buildClubUpdateData(data),
        select: clubSelect
      });

      return toClubDetail(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async deactivateClubAndRemoveMembers(
    clubId: string,
    nextStatus: "INACTIVE" | "ARCHIVED",
    extraData?: UpdateClubPersistenceInput
  ): Promise<ClubDetailResponse> {
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.clubMember.updateMany({
          where: {
            clubId,
            role: { not: PrismaClubMemberRole.OWNER },
            status: { not: PrismaClubMemberStatus.REMOVED }
          },
          data: {
            status: PrismaClubMemberStatus.REMOVED,
            role: PrismaClubMemberRole.MEMBER,
            joinedAt: null
          }
        });

        return tx.club.update({
          where: { id: clubId },
          data: {
            ...(extraData ? buildClubUpdateData(extraData) : {}),
            status: nextStatus as PrismaClubStatus,
            pendingTier: null,
            nextBillingAt: null,
            billingCycleKey: null
          },
          select: clubSelect
        });
      });

      return toClubDetail(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async findDueRenewalClubs(
    now: Date
  ): Promise<DueRenewalClubRecord[]> {
    const clubs = await this.prisma.club.findMany({
      where: {
        status: PrismaClubStatus.ACTIVE,
        monthlyCoinCost: { gt: 0 },
        nextBillingAt: { lte: now }
      },
      select: {
        id: true,
        name: true,
        ownerId: true,
        tier: true,
        pendingTier: true,
        monthlyCoinCost: true,
        lastBilledAt: true,
        nextBillingAt: true,
        billingCycleKey: true
      }
    });

    return clubs.map((club) => ({
      id: club.id,
      name: club.name,
      ownerId: club.ownerId,
      tier: club.tier as ClubTier,
      pendingTier: (club.pendingTier ?? null) as ClubTier | null,
      monthlyCoinCost: club.monthlyCoinCost,
      lastBilledAt: club.lastBilledAt,
      nextBillingAt: club.nextBillingAt,
      billingCycleKey: club.billingCycleKey
    }));
  }

  public async ensureBillingCycleKey(
    clubId: string,
    billingCycleKey: string
  ): Promise<void> {
    await this.prisma.club.updateMany({
      where: {
        id: clubId,
        billingCycleKey: null
      },
      data: {
        billingCycleKey
      }
    });
  }

  public async markClubRenewed(
    clubId: string,
    params: {
      lastBilledAt: Date;
      nextBillingAt: Date;
      billingCycleKey: string;
    }
  ): Promise<void> {
    await this.prisma.club.update({
      where: { id: clubId },
      data: {
        lastBilledAt: params.lastBilledAt,
        nextBillingAt: params.nextBillingAt,
        billingCycleKey: params.billingCycleKey
      }
    });
  }

  public async applyPlanTransitionAndTrimMembers(
    clubId: string,
    params: PlanTransitionParams
  ): Promise<ClubDetailResponse> {
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const activeMembers = await tx.clubMember.findMany({
          where: {
            clubId,
            status: PrismaClubMemberStatus.ACTIVE
          },
          select: {
            id: true,
            role: true,
            joinedAt: true,
            createdAt: true
          }
        });

        const roleRank: Record<PrismaClubMemberRole, number> = {
          [PrismaClubMemberRole.OWNER]: 0,
          [PrismaClubMemberRole.ADMIN]: 1,
          [PrismaClubMemberRole.MEMBER]: 2
        };

        const sorted = [...activeMembers].sort((a, b) => {
          const rankDiff = roleRank[a.role] - roleRank[b.role];
          if (rankDiff !== 0) return rankDiff;
          const aJoined = (a.joinedAt ?? a.createdAt).getTime();
          const bJoined = (b.joinedAt ?? b.createdAt).getTime();
          if (aJoined !== bJoined) return aJoined - bJoined;
          return a.createdAt.getTime() - b.createdAt.getTime();
        });

        const toRemoveIds = sorted
          .slice(params.maxMembers)
          .filter((member) => member.role !== PrismaClubMemberRole.OWNER)
          .map((member) => member.id);

        if (toRemoveIds.length > 0) {
          await tx.clubMember.updateMany({
            where: {
              id: { in: toRemoveIds }
            },
            data: {
              status: PrismaClubMemberStatus.REMOVED,
              role: PrismaClubMemberRole.MEMBER,
              joinedAt: null
            }
          });
        }

        return tx.club.update({
          where: { id: clubId },
          data: {
            tier: params.tier as PrismaClubTier,
            maxMembers: params.maxMembers,
            monthlyCoinCost: params.monthlyCoinCost,
            pendingTier: params.pendingTier as PrismaClubTier | null,
            lastBilledAt: params.lastBilledAt,
            nextBillingAt: params.nextBillingAt,
            billingCycleKey: params.billingCycleKey
          },
          select: clubSelect
        });
      });

      return toClubDetail(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async listActiveProfileClubs(
    userId: string
  ): Promise<ProfileClubMembershipView[]> {
    const clubs = await this.prisma.club.findMany({
      where: {
        status: PrismaClubStatus.ACTIVE,
        OR: [
          { ownerId: userId },
          {
            members: {
              some: {
                userId,
                status: PrismaClubMemberStatus.ACTIVE
              }
            }
          }
        ]
      },
      orderBy: [{ createdAt: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        logoUrl: true,
        city: true,
        state: true,
        country: true,
        ownerId: true,
        createdAt: true,
        members: {
          where: {
            userId,
            status: PrismaClubMemberStatus.ACTIVE
          },
          select: {
            role: true,
            joinedAt: true,
            showOnProfile: true
          },
          take: 1
        }
      }
    });

    const roleOrder: Record<ClubMemberRole, number> = {
      OWNER: 0,
      ADMIN: 1,
      MEMBER: 2
    };

    return clubs
      .map((club) => {
        const member = club.members[0];
        const role: ClubMemberRole =
          club.ownerId === userId
            ? "OWNER"
            : ((member?.role ?? "MEMBER") as ClubMemberRole);
        return {
          clubId: club.id,
          clubSlug: club.slug,
          clubName: club.name,
          clubLogoUrl: club.logoUrl ?? null,
          city: club.city ?? null,
          state: club.state ?? null,
          country: club.country,
          role,
          joinedAt: member?.joinedAt ?? club.createdAt,
          showOnProfile: member?.showOnProfile ?? true
        };
      })
      .sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);
  }

  public async updateMemberProfileVisibility(
    clubId: string,
    userId: string,
    showOnProfile: boolean
  ): Promise<ClubMemberView | null> {
    const existing = await this.prisma.clubMember.findUnique({
      where: {
        clubId_userId: { clubId, userId }
      },
      select: {
        id: true,
        status: true
      }
    });

    if (!existing || existing.status !== PrismaClubMemberStatus.ACTIVE) {
      return null;
    }

    const updated = await this.prisma.clubMember.update({
      where: { id: existing.id },
      data: { showOnProfile },
      select: memberSelect
    });

    return toMemberView(updated);
  }

  public async listMemberClubs(
    userId: string
  ): Promise<MyClubMembershipSummary[]> {
    const clubs = await this.prisma.club.findMany({
      where: {
        status: PrismaClubStatus.ACTIVE,
        OR: [
          { ownerId: userId },
          {
            members: {
              some: {
                userId,
                status: PrismaClubMemberStatus.ACTIVE
              }
            }
          }
        ]
      },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        ...clubSummarySelect,
        members: {
          where: {
            userId,
            status: PrismaClubMemberStatus.ACTIVE
          },
          select: {
            role: true,
            joinedAt: true
          },
          take: 1
        }
      }
    });

    const roleOrder: Record<ClubMemberRole, number> = {
      OWNER: 0,
      ADMIN: 1,
      MEMBER: 2
    };

    return clubs
      .map((club) => {
        const member = club.members[0];
        const myRole: ClubMemberRole =
          club.ownerId === userId
            ? "OWNER"
            : ((member?.role ?? "MEMBER") as ClubMemberRole);
        return {
          ...toClubSummary(club),
          myRole,
          joinedAt: member?.joinedAt ?? club.createdAt
        };
      })
      .sort((a, b) => roleOrder[a.myRole] - roleOrder[b.myRole]);
  }
}
