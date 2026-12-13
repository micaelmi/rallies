import { randomUUID } from "node:crypto";
import { AppError } from "../../shared/errors/app-error.js";
import type { NotificationsWriter } from "../notifications/notifications.types.js";
import type { WalletService } from "../wallet/wallet.service.js";
import { InsufficientBalanceError } from "../wallet/wallet.types.js";
import {
  CLUB_TIER_CONFIG,
  ClubMemberLimitReachedError,
  ClubNotFoundError,
  UnauthorizedClubActionError,
  type ClubDetailResponse,
  type ClubMemberRole,
  type ClubMemberStatus,
  type ClubMemberView,
  type ClubProfilesLookup,
  type ClubsRepository,
  type ClubTier,
  type CreateClubInput,
  type MyClubMembershipsResponse,
  type OwnedClubsResponse,
  type ProcessRenewalsResult,
  type ProfileClubsResponse,
  type SearchClubsFilters,
  type SearchClubsResponse,
  type UpdateClubInput,
  type UpdateClubMemberInput,
  type UpdateClubPersistenceInput
} from "./clubs.types.js";

const slugifyClubName = (name: string): string => {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  return base || "club";
};

const addOneMonth = (from: Date): Date => {
  const next = new Date(from.getTime());
  next.setUTCMonth(next.getUTCMonth() + 1);
  return next;
};

export class ClubsService {
  public constructor(
    private readonly clubsRepository: ClubsRepository,
    private readonly walletService: WalletService,
    private readonly notifications?: NotificationsWriter,
    private readonly profilesLookup?: ClubProfilesLookup
  ) {}

  public async createClub(
    ownerId: string,
    input: CreateClubInput
  ): Promise<ClubDetailResponse> {
    const tier: ClubTier = input.tier ?? "FREE";
    const tierConfig = CLUB_TIER_CONFIG[tier];
    const now = new Date();
    const isPaid = tierConfig.monthlyCoinCost > 0;

    const slug =
      input.slug ?? `${slugifyClubName(input.name)}-${Date.now().toString(36)}`;

    if (isPaid) {
      await this.walletService.consumeCredits(
        ownerId,
        tierConfig.monthlyCoinCost,
        "CLUB_SUBSCRIPTION_CREATE",
        input.idempotencyKey,
        `Create ${tier} club ${input.name} (monthly plan)`
      );
    }

    const {
      idempotencyKey: _idempotencyKey,
      slug: _slug,
      tier: _tier,
      ...rest
    } = input;

    return this.clubsRepository.createClub(ownerId, {
      ...rest,
      slug,
      tier,
      maxMembers: tierConfig.maxMembers,
      monthlyCoinCost: tierConfig.monthlyCoinCost,
      lastBilledAt: isPaid ? now : null,
      nextBillingAt: isPaid ? addOneMonth(now) : null,
      billingCycleKey: isPaid ? randomUUID() : null
    });
  }

  public async searchClubs(
    filters: SearchClubsFilters
  ): Promise<SearchClubsResponse> {
    return this.clubsRepository.searchClubs(filters);
  }

  public async listOwnedClubs(ownerId: string): Promise<OwnedClubsResponse> {
    const items = await this.clubsRepository.listOwnedClubs(ownerId);
    return { items };
  }

  public async listMemberClubs(
    userId: string
  ): Promise<MyClubMembershipsResponse> {
    const items = await this.clubsRepository.listMemberClubs(userId);
    return { items };
  }

  public async getClubById(
    clubId: string,
    requester?: {
      userId?: string | undefined;
      role?: "USER" | "PLATFORM_ADMIN" | undefined;
    }
  ): Promise<ClubDetailResponse> {
    const club = await this.clubsRepository.findClubById(clubId);

    if (!club) {
      throw new ClubNotFoundError(clubId);
    }

    if (
      club.status !== "ACTIVE" &&
      requester?.userId !== club.ownerId &&
      requester?.role !== "PLATFORM_ADMIN"
    ) {
      throw new ClubNotFoundError(clubId);
    }

    return club;
  }

  private assertOwnerOrAdmin(
    club: ClubDetailResponse,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): void {
    if (club.ownerId !== actor.userId && actor.role !== "PLATFORM_ADMIN") {
      throw new UnauthorizedClubActionError({
        clubId: club.id,
        actorUserId: actor.userId
      });
    }
  }

  public async updateClub(
    clubId: string,
    input: UpdateClubInput,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): Promise<ClubDetailResponse> {
    const club = await this.clubsRepository.findClubById(clubId);
    if (!club) {
      throw new ClubNotFoundError(clubId);
    }

    this.assertOwnerOrAdmin(club, actor);

    const { idempotencyKey, ...restInput } = input;
    const persistenceData: UpdateClubPersistenceInput = { ...restInput };

    const targetTier: ClubTier = input.tier ?? club.tier;
    const targetConfig = CLUB_TIER_CONFIG[targetTier];

    if (input.tier !== undefined) {
      persistenceData.tier = targetTier;
      persistenceData.maxMembers = targetConfig.maxMembers;
      persistenceData.monthlyCoinCost = targetConfig.monthlyCoinCost;
    }

    // Deactivating or archiving stops billing and removes non-owner members
    if (input.status === "INACTIVE" || input.status === "ARCHIVED") {
      return this.clubsRepository.deactivateClubAndRemoveMembers(
        club.id,
        input.status,
        persistenceData
      );
    }

    const nextStatus = input.status ?? club.status;
    if (nextStatus === "ACTIVE") {
      if (targetConfig.monthlyCoinCost === 0) {
        if (input.tier !== undefined) {
          persistenceData.lastBilledAt = null;
          persistenceData.nextBillingAt = null;
          persistenceData.billingCycleKey = null;
        }
      } else {
        const needsCharge =
          club.status !== "ACTIVE" ||
          (input.tier !== undefined && targetTier !== club.tier) ||
          club.nextBillingAt === null;

        if (needsCharge) {
          const now = new Date();
          await this.walletService.consumeCredits(
            club.ownerId,
            targetConfig.monthlyCoinCost,
            "CLUB_SUBSCRIPTION_ACTIVATE",
            idempotencyKey ?? randomUUID(),
            `Activate ${targetTier} club ${input.name ?? club.name}`
          );
          persistenceData.lastBilledAt = now;
          persistenceData.nextBillingAt = addOneMonth(now);
          persistenceData.billingCycleKey = randomUUID();
        }
      }
    }

    return this.clubsRepository.updateClub(club.id, persistenceData);
  }

  public async deactivateClub(
    clubId: string,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): Promise<ClubDetailResponse> {
    const club = await this.clubsRepository.findClubById(clubId);
    if (!club) {
      throw new ClubNotFoundError(clubId);
    }

    this.assertOwnerOrAdmin(club, actor);
    return this.clubsRepository.deactivateClubAndRemoveMembers(
      club.id,
      "INACTIVE"
    );
  }

  public async archiveClub(
    clubId: string,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): Promise<ClubDetailResponse> {
    const club = await this.clubsRepository.findClubById(clubId);
    if (!club) {
      throw new ClubNotFoundError(clubId);
    }

    this.assertOwnerOrAdmin(club, actor);
    return this.clubsRepository.deactivateClubAndRemoveMembers(
      club.id,
      "ARCHIVED"
    );
  }

  private assertHasMemberSlot(club: ClubDetailResponse): void {
    const effectiveLimit =
      club.maxMembers ?? CLUB_TIER_CONFIG[club.tier]?.maxMembers ?? null;
    if (effectiveLimit !== null && club.memberCount >= effectiveLimit) {
      throw new ClubMemberLimitReachedError(club.id, effectiveLimit);
    }
  }

  public async requestMembership(
    clubId: string,
    userId: string
  ): Promise<ClubMemberView> {
    const club = await this.clubsRepository.findClubById(clubId);

    if (!club || club.status !== "ACTIVE") {
      throw new ClubNotFoundError(clubId);
    }

    const existing = await this.clubsRepository.getClubMember(club.id, userId);

    if (existing?.status === "ACTIVE") {
      throw new AppError({
        code: "ALREADY_CLUB_MEMBER",
        messageKey: "errors.clubs.already_member",
        statusCode: 409,
        details: { clubId: club.id }
      });
    }

    if (existing?.status === "REQUESTED") {
      return existing;
    }

    this.assertHasMemberSlot(club);

    const requestedMember = await this.clubsRepository.upsertClubMember(
      club.id,
      userId,
      "REQUESTED",
      "MEMBER",
      null
    );

    if (this.notifications) {
      const managerUserIds = Array.from(
        new Set([
          club.ownerId,
          ...club.members
            .filter(
              (m) =>
                m.status === "ACTIVE" &&
                (m.role === "OWNER" || m.role === "ADMIN")
            )
            .map((m) => m.userId)
        ])
      ).filter((managerId) => managerId !== userId);

      await this.notifications.emitMany(
        managerUserIds.map((managerUserId) => ({
          userId: managerUserId,
          actorUserId: userId,
          type: "CLUB_JOIN_REQUEST" as const,
          actionStatus: "PENDING" as const,
          entityType: "CLUB_MEMBER",
          entityId: `${club.id}:${userId}`,
          dedupeKey: `club_join_req:${club.id}:${userId}`,
          payload: {
            clubId: club.id,
            clubSlug: club.slug,
            clubName: club.name,
            requesterUserId: userId,
            requesterName:
              requestedMember.fullName ?? requestedMember.username ?? null,
            requesterUsername: requestedMember.username ?? null
          }
        }))
      );
    }

    return requestedMember;
  }

  public async respondToMembership(
    clubId: string,
    targetUserId: string,
    input: UpdateClubMemberInput,
    actorUserId: string
  ): Promise<ClubMemberView> {
    const club = await this.clubsRepository.findClubById(clubId);

    if (!club) {
      throw new ClubNotFoundError(clubId);
    }

    const actor = await this.clubsRepository.getClubMember(club.id, actorUserId);

    if (
      !actor ||
      actor.status !== "ACTIVE" ||
      (actor.role !== "OWNER" && actor.role !== "ADMIN")
    ) {
      throw new UnauthorizedClubActionError({ clubId: club.id, actorUserId });
    }

    const target = await this.clubsRepository.getClubMember(
      club.id,
      targetUserId
    );

    if (!target) {
      throw new AppError({
        code: "CLUB_MEMBER_NOT_FOUND",
        messageKey: "errors.clubs.member_not_found",
        statusCode: 404,
        details: { clubId: club.id, userId: targetUserId }
      });
    }

    // Nobody can modify/remove the club OWNER except owner preserving ownership
    if (target.role === "OWNER") {
      if (actor.role !== "OWNER" || input.status === "REMOVED" || input.action === "REMOVE" || input.action === "REJECT") {
        throw new UnauthorizedClubActionError({ clubId, targetUserId });
      }
    }

    // Only OWNER can promote to ADMIN, demote ADMIN -> MEMBER, or remove an ADMIN
    if (input.role === "OWNER") {
      throw new UnauthorizedClubActionError({ clubId, targetUserId });
    }

    if (
      actor.role === "ADMIN" &&
      (target.role === "ADMIN" ||
        (input.role !== undefined && input.role !== target.role))
    ) {
      throw new UnauthorizedClubActionError({ clubId, targetUserId });
    }

    let nextStatus: ClubMemberStatus = input.status ?? target.status;
    let nextRole: ClubMemberRole = input.role ?? target.role;
    let nextJoinedAt: Date | null = target.joinedAt;

    if (input.action === "ACCEPT") {
      if (target.status !== "ACTIVE") {
        this.assertHasMemberSlot(club);
      }
      nextStatus = "ACTIVE";
      nextJoinedAt = target.joinedAt ?? new Date();
    } else if (input.action === "REJECT" || input.action === "REMOVE") {
      nextStatus = "REMOVED";
      nextRole = "MEMBER";
      nextJoinedAt = null;
    } else if (nextStatus === "ACTIVE") {
      if (target.status !== "ACTIVE") {
        this.assertHasMemberSlot(club);
      }
      if (!nextJoinedAt) {
        nextJoinedAt = new Date();
      }
    } else if (nextStatus === "REMOVED") {
      nextRole = "MEMBER";
      nextJoinedAt = null;
    }

    const wasRequested = target.status === "REQUESTED";

    const updated = await this.clubsRepository.updateMemberStatus(
      club.id,
      targetUserId,
      nextStatus,
      nextRole,
      nextJoinedAt
    );

    if (
      this.notifications &&
      wasRequested &&
      (nextStatus === "ACTIVE" || nextStatus === "REMOVED")
    ) {
      await this.notifications.resolveByEntity({
        entityType: "CLUB_MEMBER",
        entityId: `${club.id}:${targetUserId}`,
        actionStatus: nextStatus === "ACTIVE" ? "ACCEPTED" : "DECLINED",
        markAsRead: true
      });

      await this.notifications.emit({
        userId: targetUserId,
        actorUserId,
        type:
          nextStatus === "ACTIVE"
            ? "CLUB_JOIN_APPROVED"
            : "CLUB_JOIN_REJECTED",
        actionStatus: "NONE",
        entityType: "CLUB",
        entityId: club.id,
        dedupeKey: null,
        payload: {
          clubId: club.id,
          clubSlug: club.slug,
          clubName: club.name
        }
      });
    }

    return updated;
  }

  public async listProfileClubs(
    username: string,
    requester?: {
      userId?: string | undefined;
      role?: "USER" | "PLATFORM_ADMIN" | undefined;
    }
  ): Promise<ProfileClubsResponse> {
    if (!this.profilesLookup) {
      throw new AppError({
        code: "PROFILE_LOOKUP_UNAVAILABLE",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 500
      });
    }

    const cleanUsername = username.trim().replace(/^@+/, "");
    const owner = await this.profilesLookup.resolveVisibleProfileOwnerByUsername(
      cleanUsername,
      requester
    );
    const isOwnerOrAdmin =
      requester?.role === "PLATFORM_ADMIN" ||
      (requester?.userId !== undefined && requester.userId === owner.userId);
    const showClubsOnProfile = owner.showClubsOnProfile ?? true;

    if (!isOwnerOrAdmin && !showClubsOnProfile) {
      return {
        username: owner.username,
        showClubsOnProfile: false,
        canManageVisibility: false,
        items: []
      };
    }

    const memberships =
      (await this.clubsRepository.listActiveProfileClubs?.(owner.userId)) ??
      [];

    return {
      username: owner.username,
      showClubsOnProfile,
      canManageVisibility: isOwnerOrAdmin,
      items: isOwnerOrAdmin
        ? memberships
        : memberships.filter((item) => item.showOnProfile)
    };
  }

  public async updateMyProfileMembershipVisibility(
    clubId: string,
    userId: string,
    showOnProfile: boolean
  ): Promise<ClubMemberView> {
    const updated = await this.clubsRepository.updateMemberProfileVisibility?.(
      clubId,
      userId,
      showOnProfile
    );
    if (!updated) {
      throw new AppError({
        code: "CLUB_MEMBER_NOT_FOUND",
        messageKey: "errors.clubs.member_not_found",
        statusCode: 404,
        details: { clubId, userId }
      });
    }
    return updated;
  }

  public async processDueClubRenewals(
    now: Date = new Date()
  ): Promise<ProcessRenewalsResult> {
    const dueClubs = await this.clubsRepository.findDueRenewalClubs(now);
    let renewed = 0;
    let deactivated = 0;

    for (const club of dueClubs) {
      if (club.monthlyCoinCost <= 0) {
        continue;
      }

      let cycleKey = club.billingCycleKey;
      if (!cycleKey) {
        cycleKey = randomUUID();
        await this.clubsRepository.ensureBillingCycleKey(club.id, cycleKey);
      }

      try {
        await this.walletService.consumeCredits(
          club.ownerId,
          club.monthlyCoinCost,
          "CLUB_MONTHLY_RENEWAL",
          cycleKey,
          `Monthly renewal for ${club.tier} club ${club.name}`
        );

        const nextBillingBase =
          club.nextBillingAt && club.nextBillingAt.getTime() <= now.getTime()
            ? club.nextBillingAt
            : now;

        await this.clubsRepository.markClubRenewed(club.id, {
          lastBilledAt: now,
          nextBillingAt: addOneMonth(nextBillingBase),
          billingCycleKey: randomUUID()
        });
        renewed++;
      } catch (error) {
        if (error instanceof InsufficientBalanceError) {
          await this.clubsRepository.deactivateClubAndRemoveMembers(
            club.id,
            "INACTIVE"
          );
          deactivated++;
        }
      }
    }

    return {
      processed: dueClubs.length,
      renewed,
      deactivated
    };
  }
}
