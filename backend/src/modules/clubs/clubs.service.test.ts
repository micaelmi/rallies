import { describe, expect, it, vi } from "vitest";
import { InsufficientBalanceError } from "../wallet/wallet.types.js";
import type { WalletService } from "../wallet/wallet.service.js";
import { ClubsService } from "./clubs.service.js";
import {
  CLUB_TIER_CONFIG,
  ClubMemberLimitReachedError,
  ClubNotFoundError,
  UnauthorizedClubActionError,
  type ClubDetailResponse,
  type ClubMemberView,
  type ClubsRepository
} from "./clubs.types.js";

const now = new Date("2026-11-28T11:00:00.000Z");

const makeMember = (
  overrides: Partial<ClubMemberView> = {}
): ClubMemberView => ({
  id: "member_1",
  clubId: "club_1",
  userId: "user_owner",
  username: "owner_tt",
  fullName: "Club Owner",
  avatarUrl: null,
  role: "OWNER",
  status: "ACTIVE",
  showOnProfile: true,
  joinedAt: now,
  createdAt: now,
  updatedAt: now,
  ...overrides
});

const makeClub = (
  overrides: Partial<ClubDetailResponse> = {}
): ClubDetailResponse => ({
  id: "club_1",
  name: "Pinheiros Table Tennis",
  slug: "pinheiros-table-tennis",
  description: "Competitive and social club in Sao Paulo.",
  logoUrl: null,
  backgroundImageUrl: null,
  backgroundColorHex: null,
  email: "club@pinheiros.example.com",
  phone: null,
  instagramUrl: null,
  otherContacts: null,
  pricesDescription: null,
  trainingTimes: null,
  country: "Brazil",
  cep: null,
  state: "SP",
  city: "Sao Paulo",
  address: "Rua Hans Nobiling, 100",
  addressComplement: null,
  mapsUrl: null,
  tier: "STANDARD",
  pendingTier: null,
  maxMembers: 35,
  monthlyCoinCost: 250,
  lastBilledAt: now,
  nextBillingAt: new Date("2026-12-28T11:00:00.000Z"),
  ownerId: "user_owner",
  status: "ACTIVE",
  memberCount: 1,
  members: [makeMember()],
  createdAt: now,
  updatedAt: now,
  ...overrides
});

const createMockClubsRepository = (): {
  [K in keyof ClubsRepository]: ReturnType<typeof vi.fn<ClubsRepository[K]>>;
} => ({
  createClub: vi.fn(),
  findClubById: vi.fn(),
  listOwnedClubs: vi.fn(),
  updateClub: vi.fn(),
  deactivateClubAndRemoveMembers: vi.fn(),
  searchClubs: vi.fn(),
  getClubMember: vi.fn(),
  upsertClubMember: vi.fn(),
  updateMemberStatus: vi.fn(),
  findDueRenewalClubs: vi.fn(),
  ensureBillingCycleKey: vi.fn(),
  markClubRenewed: vi.fn(),
  applyPlanTransitionAndTrimMembers: vi.fn(),
  listActiveProfileClubs: vi.fn(),
  updateMemberProfileVisibility: vi.fn(),
  listMemberClubs: vi.fn()
});

const createMockWalletService = () =>
  ({
    consumeCredits: vi.fn()
  }) as unknown as WalletService & {
    consumeCredits: ReturnType<typeof vi.fn>;
  };

describe("ClubsService", () => {
  const validKey = "550e8400-e29b-41d4-a716-446655440301";

  it("creates a FREE tier club without charging wallet credits", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    const freeClub = makeClub({
      tier: "FREE",
      maxMembers: CLUB_TIER_CONFIG.FREE.maxMembers,
      monthlyCoinCost: 0,
      lastBilledAt: null,
      nextBillingAt: null
    });
    repo.createClub.mockResolvedValue(freeClub);

    const service = new ClubsService(repo, wallet);
    const result = await service.createClub("user_owner", {
      name: "Neighborhood Spin",
      slug: "neighborhood-spin",
      description: "Free community club.",
      email: "club@pinheiros.example.com",
      country: "Brazil",
      address: "Rua Hans Nobiling, 100",
      tier: "FREE",
      idempotencyKey: validKey
    });

    expect(result.tier).toBe("FREE");
    expect(wallet.consumeCredits).not.toHaveBeenCalled();
    expect(repo.createClub).toHaveBeenCalledWith(
      "user_owner",
      expect.objectContaining({
        tier: "FREE",
        maxMembers: 5,
        monthlyCoinCost: 0,
        nextBillingAt: null,
        billingCycleKey: null
      })
    );
  });

  it("charges monthly coins for STANDARD and SUPER club tiers before persisting", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    wallet.consumeCredits.mockResolvedValue({
      wallet: { balance: 1000 },
      alreadyProcessed: false
    });
    repo.createClub.mockImplementation(async (_ownerId, data) =>
      makeClub({
        tier: data.tier,
        maxMembers: data.maxMembers,
        monthlyCoinCost: data.monthlyCoinCost
      })
    );

    const service = new ClubsService(repo, wallet);
    const standardResult = await service.createClub("user_owner", {
      name: "Pinheiros Table Tennis",
      slug: "pinheiros-table-tennis",
      description: "Competitive and social club in Sao Paulo.",
      email: "club@pinheiros.example.com",
      country: "Brazil",
      state: "SP",
      city: "Sao Paulo",
      address: "Rua Hans Nobiling, 100",
      tier: "STANDARD",
      idempotencyKey: validKey
    });

    expect(standardResult.maxMembers).toBe(35);
    expect(wallet.consumeCredits).toHaveBeenCalledWith(
      "user_owner",
      CLUB_TIER_CONFIG.STANDARD.monthlyCoinCost,
      "CLUB_SUBSCRIPTION_CREATE",
      validKey,
      "Create STANDARD club Pinheiros Table Tennis (monthly plan)"
    );

    const superResult = await service.createClub("user_owner", {
      name: "Super Spin Arena",
      slug: "super-spin-arena",
      description: "High capacity arena.",
      email: "super@example.com",
      country: "Brazil",
      address: "Av Paulista, 1000",
      tier: "SUPER",
      idempotencyKey: validKey
    });

    expect(superResult.maxMembers).toBe(150);
    expect(wallet.consumeCredits).toHaveBeenCalledWith(
      "user_owner",
      CLUB_TIER_CONFIG.SUPER.monthlyCoinCost,
      "CLUB_SUBSCRIPTION_CREATE",
      validKey,
      "Create SUPER club Super Spin Arena (monthly plan)"
    );
  });

  it("aborts paid club creation when wallet balance is insufficient", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    wallet.consumeCredits.mockRejectedValue(
      new InsufficientBalanceError(10, CLUB_TIER_CONFIG.STANDARD.monthlyCoinCost)
    );

    const service = new ClubsService(repo, wallet);

    await expect(
      service.createClub("user_owner", {
        name: "Pinheiros Table Tennis",
        description: "Competitive club",
        email: "club@pinheiros.example.com",
        country: "Brazil",
        address: "Rua Hans Nobiling, 100",
        tier: "STANDARD",
        idempotencyKey: validKey
      })
    ).rejects.toBeInstanceOf(InsufficientBalanceError);

    expect(repo.createClub).not.toHaveBeenCalled();
  });

  it("allows OWNER to promote, demote, and remove ADMINs, but blocks ADMIN from demoting or removing ADMINs", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    repo.findClubById.mockResolvedValue(makeClub());

    const service = new ClubsService(repo, wallet);

    // Owner promotes MEMBER -> ADMIN
    repo.getClubMember
      .mockResolvedValueOnce(makeMember({ userId: "user_owner", role: "OWNER" }))
      .mockResolvedValueOnce(
        makeMember({ id: "member_2", userId: "user_2", role: "MEMBER" })
      );
    repo.updateMemberStatus.mockResolvedValueOnce(
      makeMember({ id: "member_2", userId: "user_2", role: "ADMIN" })
    );

    const promoted = await service.respondToMembership(
      "club_1",
      "user_2",
      { role: "ADMIN" },
      "user_owner"
    );
    expect(promoted.role).toBe("ADMIN");

    // Owner demotes ADMIN -> MEMBER
    repo.getClubMember
      .mockResolvedValueOnce(makeMember({ userId: "user_owner", role: "OWNER" }))
      .mockResolvedValueOnce(
        makeMember({ id: "member_2", userId: "user_2", role: "ADMIN" })
      );
    repo.updateMemberStatus.mockResolvedValueOnce(
      makeMember({ id: "member_2", userId: "user_2", role: "MEMBER" })
    );

    const demoted = await service.respondToMembership(
      "club_1",
      "user_2",
      { role: "MEMBER" },
      "user_owner"
    );
    expect(demoted.role).toBe("MEMBER");

    // Admin CANNOT demote or remove another Admin
    repo.getClubMember
      .mockResolvedValueOnce(makeMember({ userId: "user_admin_1", role: "ADMIN" }))
      .mockResolvedValueOnce(
        makeMember({ id: "member_admin_2", userId: "user_admin_2", role: "ADMIN" })
      );

    await expect(
      service.respondToMembership(
        "club_1",
        "user_admin_2",
        { role: "MEMBER" },
        "user_admin_1"
      )
    ).rejects.toBeInstanceOf(UnauthorizedClubActionError);

    repo.getClubMember
      .mockResolvedValueOnce(makeMember({ userId: "user_admin_1", role: "ADMIN" }))
      .mockResolvedValueOnce(
        makeMember({ id: "member_admin_2", userId: "user_admin_2", role: "ADMIN" })
      );

    await expect(
      service.respondToMembership(
        "club_1",
        "user_admin_2",
        { action: "REMOVE" },
        "user_admin_1"
      )
    ).rejects.toBeInstanceOf(UnauthorizedClubActionError);

    // Admin CAN remove a regular MEMBER
    repo.getClubMember
      .mockResolvedValueOnce(makeMember({ userId: "user_admin_1", role: "ADMIN" }))
      .mockResolvedValueOnce(
        makeMember({ id: "member_3", userId: "user_3", role: "MEMBER" })
      );
    repo.updateMemberStatus.mockResolvedValueOnce(
      makeMember({ id: "member_3", userId: "user_3", role: "MEMBER", status: "REMOVED" })
    );

    const removedMember = await service.respondToMembership(
      "club_1",
      "user_3",
      { action: "REMOVE" },
      "user_admin_1"
    );
    expect(removedMember.status).toBe("REMOVED");
  });

  it("throws UnauthorizedClubActionError when a MEMBER attempts to remove another MEMBER", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    repo.findClubById.mockResolvedValue(makeClub());
    repo.getClubMember.mockResolvedValueOnce(
      makeMember({ id: "member_2", userId: "user_2", role: "MEMBER" })
    );

    const service = new ClubsService(repo, wallet);

    await expect(
      service.respondToMembership(
        "club_1",
        "user_3",
        { status: "REMOVED" },
        "user_2"
      )
    ).rejects.toBeInstanceOf(UnauthorizedClubActionError);

    expect(repo.updateMemberStatus).not.toHaveBeenCalled();
  });

  it("enforces member capacity limit when requesting membership", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    repo.findClubById.mockResolvedValue(
      makeClub({ tier: "FREE", maxMembers: 5, memberCount: 5 })
    );
    repo.getClubMember.mockResolvedValue(null);

    const service = new ClubsService(repo, wallet);

    await expect(
      service.requestMembership("club_1", "user_6")
    ).rejects.toBeInstanceOf(ClubMemberLimitReachedError);
  });

  it("hides inactive clubs from non-owners while allowing owner and platform admin", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    repo.findClubById.mockResolvedValue(
      makeClub({ ownerId: "user_owner", status: "INACTIVE" })
    );

    const service = new ClubsService(repo, wallet);

    await expect(service.getClubById("club_1")).rejects.toBeInstanceOf(
      ClubNotFoundError
    );
    await expect(
      service.getClubById("club_1", { userId: "user_other", role: "USER" })
    ).rejects.toBeInstanceOf(ClubNotFoundError);

    const ownerView = await service.getClubById("club_1", {
      userId: "user_owner",
      role: "USER"
    });
    expect(ownerView.id).toBe("club_1");

    const adminView = await service.getClubById("club_1", {
      userId: "user_admin",
      role: "PLATFORM_ADMIN"
    });
    expect(adminView.id).toBe("club_1");
  });

  it("allows owner and platform admin to update, deactivate, or archive a club", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    const existing = makeClub({ ownerId: "user_owner" });
    repo.findClubById.mockResolvedValue(existing);
    repo.updateClub.mockImplementation(async (_clubId, data) => ({
      ...existing,
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.city !== undefined ? { city: data.city } : {}),
      ...(data.status !== undefined ? { status: data.status } : {})
    }));
    repo.deactivateClubAndRemoveMembers.mockImplementation(
      async (_clubId, nextStatus) => ({
        ...existing,
        status: nextStatus,
        memberCount: 1,
        nextBillingAt: null,
        lastBilledAt: null
      })
    );

    const service = new ClubsService(repo, wallet);

    const ownerUpdated = await service.updateClub(
      "club_1",
      { name: "Pinheiros Updated" },
      { userId: "user_owner", role: "USER" }
    );
    expect(ownerUpdated.name).toBe("Pinheiros Updated");

    await expect(
      service.updateClub(
        "club_1",
        { name: "Hijacked" },
        { userId: "user_other", role: "USER" }
      )
    ).rejects.toBeInstanceOf(UnauthorizedClubActionError);

    const deactivated = await service.deactivateClub("club_1", {
      userId: "user_owner",
      role: "USER"
    });
    expect(deactivated.status).toBe("INACTIVE");
    expect(repo.deactivateClubAndRemoveMembers).toHaveBeenCalledWith(
      "club_1",
      "INACTIVE"
    );

    const archived = await service.archiveClub("club_1", {
      userId: "user_owner",
      role: "USER"
    });
    expect(archived.status).toBe("ARCHIVED");

    await expect(
      service.deactivateClub("club_1", { userId: "user_other", role: "USER" })
    ).rejects.toBeInstanceOf(UnauthorizedClubActionError);
  });

  it("renews due paid clubs and auto-deactivates clubs with insufficient wallet balance", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    const checkTime = new Date("2026-12-28T12:00:00.000Z");

    repo.findDueRenewalClubs.mockResolvedValue([
      {
        id: "club_ok",
        name: "Solvent Club",
        ownerId: "user_1",
        tier: "STANDARD",
        pendingTier: null,
        monthlyCoinCost: 250,
        lastBilledAt: new Date("2026-11-28T11:00:00.000Z"),
        nextBillingAt: new Date("2026-12-28T11:00:00.000Z"),
        billingCycleKey: "cycle_ok"
      },
      {
        id: "club_broke",
        name: "Broke Club",
        ownerId: "user_2",
        tier: "SUPER",
        pendingTier: null,
        monthlyCoinCost: 600,
        lastBilledAt: new Date("2026-11-28T10:00:00.000Z"),
        nextBillingAt: new Date("2026-12-28T10:00:00.000Z"),
        billingCycleKey: "cycle_broke"
      }
    ]);

    wallet.consumeCredits
      .mockResolvedValueOnce({ wallet: { balance: 500 }, alreadyProcessed: false })
      .mockRejectedValueOnce(new InsufficientBalanceError(50, 600));

    const service = new ClubsService(repo, wallet);
    const summary = await service.processDueClubRenewals(checkTime);

    expect(summary).toEqual({ processed: 2, renewed: 1, deactivated: 1 });
    expect(wallet.consumeCredits).toHaveBeenCalledWith(
      "user_1",
      250,
      "CLUB_MONTHLY_RENEWAL",
      "cycle_ok",
      "Monthly renewal for STANDARD club Solvent Club"
    );
    expect(repo.markClubRenewed).toHaveBeenCalledWith(
      "club_ok",
      expect.objectContaining({
        lastBilledAt: checkTime
      })
    );
    expect(repo.deactivateClubAndRemoveMembers).toHaveBeenCalledWith(
      "club_broke",
      "INACTIVE"
    );
  });

  it("lists all owned clubs across active and inactive statuses", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    const activeClub = makeClub({ id: "club_active", status: "ACTIVE" });
    const inactiveClub = makeClub({ id: "club_inactive", status: "INACTIVE" });
    const archivedClub = makeClub({ id: "club_archived", status: "ARCHIVED" });
    repo.listOwnedClubs.mockResolvedValue([
      activeClub,
      inactiveClub,
      archivedClub
    ]);

    const service = new ClubsService(repo, wallet);
    const result = await service.listOwnedClubs("user_owner");

    expect(repo.listOwnedClubs).toHaveBeenCalledWith("user_owner");
    expect(result.items).toHaveLength(3);
    expect(result.items.map((c) => c.status)).toEqual([
      "ACTIVE",
      "INACTIVE",
      "ARCHIVED"
    ]);
  });

  it("emits CLUB_JOIN_REQUEST to owner/admins on requestMembership and resolves on respondToMembership", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    const notifications = {
      emit: vi.fn(async () => null),
      emitMany: vi.fn(async () => 2),
      resolveByEntity: vi.fn(async () => 2),
      expireByEntity: vi.fn(async () => 0)
    };

    const clubWithAdmin = makeClub({
      members: [
        makeMember({ userId: "user_owner", role: "OWNER", status: "ACTIVE" }),
        makeMember({
          id: "member_admin",
          userId: "user_admin",
          role: "ADMIN",
          status: "ACTIVE"
        })
      ]
    });
    const requestedMember = makeMember({
      id: "member_req",
      userId: "user_req",
      username: "requester_tt",
      fullName: "Requester Player",
      role: "MEMBER",
      status: "REQUESTED",
      joinedAt: null
    });

    repo.findClubById.mockResolvedValue(clubWithAdmin);
    repo.getClubMember.mockResolvedValueOnce(null);
    repo.upsertClubMember.mockResolvedValue(requestedMember);

    const service = new ClubsService(repo, wallet, notifications);
    await service.requestMembership("club_1", "user_req");

    expect(notifications.emitMany).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          userId: "user_owner",
          actorUserId: "user_req",
          type: "CLUB_JOIN_REQUEST",
          actionStatus: "PENDING",
          entityType: "CLUB_MEMBER",
          entityId: "club_1:user_req"
        }),
        expect.objectContaining({
          userId: "user_admin",
          actorUserId: "user_req",
          type: "CLUB_JOIN_REQUEST",
          actionStatus: "PENDING",
          entityType: "CLUB_MEMBER",
          entityId: "club_1:user_req"
        })
      ])
    );

    repo.getClubMember
      .mockResolvedValueOnce(makeMember({ userId: "user_owner", role: "OWNER", status: "ACTIVE" }))
      .mockResolvedValueOnce(requestedMember);
    repo.updateMemberStatus.mockResolvedValue({
      ...requestedMember,
      status: "ACTIVE",
      joinedAt: now
    });

    await service.respondToMembership(
      "club_1",
      "user_req",
      { action: "ACCEPT" },
      "user_owner"
    );

    expect(notifications.resolveByEntity).toHaveBeenCalledWith({
      entityType: "CLUB_MEMBER",
      entityId: "club_1:user_req",
      actionStatus: "ACCEPTED",
      markAsRead: true
    });
    expect(notifications.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user_req",
        actorUserId: "user_owner",
        type: "CLUB_JOIN_APPROVED",
        actionStatus: "NONE"
      })
    );
  });

  it("respects showClubsOnProfile and per-membership showOnProfile for public vs owner in listProfileClubs", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    const memberships = [
      {
        clubId: "club_1",
        clubSlug: "pinheiros-tt",
        clubName: "Pinheiros TT",
        clubLogoUrl: null,
        city: "Sao Paulo",
        state: "SP",
        country: "Brazil",
        role: "MEMBER" as const,
        joinedAt: now,
        showOnProfile: true
      },
      {
        clubId: "club_2",
        clubSlug: "hidden-club",
        clubName: "Hidden Club",
        clubLogoUrl: null,
        city: "Campinas",
        state: "SP",
        country: "Brazil",
        role: "ADMIN" as const,
        joinedAt: now,
        showOnProfile: false
      }
    ];
    repo.listActiveProfileClubs = vi.fn(async () => memberships);
    repo.updateMemberProfileVisibility = vi.fn(async () =>
      makeMember({ clubId: "club_2", userId: "user_1", showOnProfile: true })
    );

    const profilesLookup = {
      resolveVisibleProfileOwnerByUsername: vi.fn(async () => ({
        userId: "user_1",
        username: "hugo_tt",
        showClubsOnProfile: true
      }))
    };

    const service = new ClubsService(repo, wallet, undefined, profilesLookup);

    const publicView = await service.listProfileClubs("hugo_tt");
    expect(publicView.canManageVisibility).toBe(false);
    expect(publicView.items.map((c) => c.clubId)).toEqual(["club_1"]);

    const ownerView = await service.listProfileClubs("hugo_tt", {
      userId: "user_1",
      role: "USER"
    });
    expect(ownerView.canManageVisibility).toBe(true);
    expect(ownerView.items.map((c) => c.clubId)).toEqual(["club_1", "club_2"]);

    profilesLookup.resolveVisibleProfileOwnerByUsername.mockResolvedValueOnce({
      userId: "user_1",
      username: "hugo_tt",
      showClubsOnProfile: false
    });
    const hiddenAllPublic = await service.listProfileClubs("hugo_tt");
    expect(hiddenAllPublic.showClubsOnProfile).toBe(false);
    expect(hiddenAllPublic.items).toHaveLength(0);

    const toggled = await service.updateMyProfileMembershipVisibility(
      "club_2",
      "user_1",
      true
    );
    expect(toggled.showOnProfile).toBe(true);
  });

  it("lists active club memberships for the authenticated user", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    const club = makeClub({ id: "club_member_1", slug: "club-member-1", name: "Member Club" });
    repo.listMemberClubs = vi.fn(async () => [
      {
        ...club,
        myRole: "MEMBER",
        joinedAt: new Date("2026-12-01T10:00:00.000Z")
      }
    ]);

    const service = new ClubsService(repo, wallet);
    const result = await service.listMemberClubs("user_1");

    expect(repo.listMemberClubs).toHaveBeenCalledWith("user_1");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.myRole).toBe("MEMBER");
    expect(result.items[0]?.slug).toBe("club-member-1");
  });

  it("handles plan upgrades (full and difference), scheduled downgrades, cancel downgrade, and renewal transitions", async () => {
    const repo = createMockClubsRepository();
    const wallet = createMockWalletService();
    const service = new ClubsService(repo, wallet);
    const idempotencyKey = "22222222-2222-4222-8222-222222222222";

    wallet.consumeCredits.mockResolvedValue({
      wallet: { balance: 1000 },
      alreadyProcessed: false
    });
    repo.updateClub.mockImplementation(async (clubId, data) =>
      makeClub({
        id: clubId,
        ...(data.tier ? { tier: data.tier } : {}),
        ...(data.pendingTier !== undefined ? { pendingTier: data.pendingTier } : {}),
        ...(data.maxMembers ? { maxMembers: data.maxMembers } : {}),
        ...(data.monthlyCoinCost !== undefined ? { monthlyCoinCost: data.monthlyCoinCost } : {})
      })
    );

    // 1. FREE -> STANDARD charges 250 coins
    repo.findClubById.mockResolvedValueOnce(
      makeClub({ tier: "FREE", monthlyCoinCost: 0, maxMembers: 5, nextBillingAt: null })
    );
    await service.changeClubPlan(
      "club_1",
      { targetTier: "STANDARD", idempotencyKey },
      { userId: "user_owner" }
    );
    expect(wallet.consumeCredits).toHaveBeenLastCalledWith(
      "user_owner",
      250,
      "CLUB_SUBSCRIPTION_UPGRADE",
      idempotencyKey,
      expect.any(String)
    );

    // 2. STANDARD -> SUPER charges only the 350-coin difference
    repo.findClubById.mockResolvedValueOnce(
      makeClub({ tier: "STANDARD", monthlyCoinCost: 250, maxMembers: 35 })
    );
    await service.changeClubPlan(
      "club_1",
      { targetTier: "SUPER", idempotencyKey },
      { userId: "user_owner" }
    );
    expect(wallet.consumeCredits).toHaveBeenLastCalledWith(
      "user_owner",
      350,
      "CLUB_SUBSCRIPTION_UPGRADE",
      idempotencyKey,
      expect.any(String)
    );

    // 3. SUPER -> STANDARD schedules downgrade without charging now
    wallet.consumeCredits.mockClear();
    repo.findClubById.mockResolvedValueOnce(
      makeClub({ tier: "SUPER", monthlyCoinCost: 600, maxMembers: 150, pendingTier: null })
    );
    const scheduled = await service.changeClubPlan(
      "club_1",
      { targetTier: "STANDARD", idempotencyKey },
      { userId: "user_owner" }
    );
    expect(wallet.consumeCredits).not.toHaveBeenCalled();
    expect(scheduled.pendingTier).toBe("STANDARD");

    // 4. Selecting current tier cancels pending downgrade
    repo.findClubById.mockResolvedValueOnce(
      makeClub({ tier: "SUPER", monthlyCoinCost: 600, maxMembers: 150, pendingTier: "STANDARD" })
    );
    const cancelled = await service.changeClubPlan(
      "club_1",
      { targetTier: "SUPER", idempotencyKey },
      { userId: "user_owner" }
    );
    expect(cancelled.pendingTier).toBeNull();

    // 5. Renewal transitions: pending FREE (no charge) and pending STANDARD (charges 250)
    const checkTime = new Date("2026-12-28T12:00:00.000Z");
    repo.findDueRenewalClubs.mockResolvedValueOnce([
      {
        id: "club_to_free",
        name: "To Free",
        ownerId: "user_1",
        tier: "STANDARD",
        pendingTier: "FREE",
        monthlyCoinCost: 250,
        lastBilledAt: new Date("2026-11-28T12:00:00.000Z"),
        nextBillingAt: checkTime,
        billingCycleKey: "c_free"
      },
      {
        id: "club_to_std",
        name: "To Std",
        ownerId: "user_2",
        tier: "SUPER",
        pendingTier: "STANDARD",
        monthlyCoinCost: 600,
        lastBilledAt: new Date("2026-11-28T12:00:00.000Z"),
        nextBillingAt: checkTime,
        billingCycleKey: "c_std"
      }
    ]);
    const renewalSummary = await service.processDueClubRenewals(checkTime);
    expect(renewalSummary).toEqual({ processed: 2, renewed: 2, deactivated: 0 });
    expect(repo.applyPlanTransitionAndTrimMembers).toHaveBeenCalledWith(
      "club_to_free",
      expect.objectContaining({
        tier: "FREE",
        maxMembers: 5,
        monthlyCoinCost: 0,
        pendingTier: null,
        nextBillingAt: null
      })
    );
    expect(wallet.consumeCredits).toHaveBeenCalledWith(
      "user_2",
      250,
      "CLUB_MONTHLY_RENEWAL",
      "c_std",
      expect.any(String)
    );
    expect(repo.applyPlanTransitionAndTrimMembers).toHaveBeenCalledWith(
      "club_to_std",
      expect.objectContaining({
        tier: "STANDARD",
        maxMembers: 35,
        monthlyCoinCost: 250,
        pendingTier: null
      })
    );
  });
});
