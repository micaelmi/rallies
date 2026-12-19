import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../shared/errors/app-error.js";
import type { WalletService } from "../wallet/wallet.service.js";
import { ProfilesService } from "./profiles.service.js";
import type {
  OwnProfile,
  ProfilesRepository,
  PublicProfile,
  PublicProfileWithOwner
} from "./profiles.types.js";

const now = new Date("2026-07-21T12:00:00.000Z");

const makeOwnProfile = (overrides: Partial<OwnProfile> = {}): OwnProfile => ({
  userId: "user_1",
  username: "hugo_tt",
  fullName: "Hugo Calderano",
  avatarUrl: null,
  city: "Rio de Janeiro",
  state: "RJ",
  country: "Brazil",
  instagramUrl: "https://www.instagram.com/hugo_tt",
  description: "Shakehand attacker",
  preferredLocale: "pt-BR",
  status: "ACTIVE",
  visibility: "PUBLIC",
  gripStyle: null,
  dominantHand: null,
  playStyle: null,
  category: null,
  hasNoRating: false,
  autoImportTournamentResults: true,
  showClubsOnProfile: true,
  ratings: [],
  bestResults: [],
  completionRewardGrantedAt: null,
  isPlayerCardComplete: false,
  followersCount: 0,
  followingCount: 0,
  createdAt: now,
  updatedAt: now,
  ...overrides
});

const makePublicProfile = (
  overrides: Partial<PublicProfile> = {}
): PublicProfile => ({
  username: "hugo_tt",
  fullName: "Hugo Calderano",
  avatarUrl: null,
  city: "Rio de Janeiro",
  state: "RJ",
  country: "Brazil",
  instagramUrl: "https://www.instagram.com/hugo_tt",
  description: "Shakehand attacker",
  visibility: "PUBLIC",
  gripStyle: "SHAKEHAND",
  dominantHand: "RIGHT",
  playStyle: "OFFENSIVE",
  category: "Absoluto",
  hasNoRating: false,
  ratings: [{ id: "rat_1", system: "CBTM", customSystemName: null, points: 2400 }],
  bestResults: [],
  followersCount: 0,
  followingCount: 0,
  isFollowing: false,
  createdAt: now,
  updatedAt: now,
  ...overrides
});

const makePublicProfileWithOwner = (
  overrides: Partial<PublicProfileWithOwner> = {}
): PublicProfileWithOwner => {
  const { isFollowing: _isFollowing, ...rest } = makePublicProfile(overrides);
  return {
    userId: "user_1",
    ...rest
  };
};

const createMockRepository = (): {
  [K in keyof ProfilesRepository]: ReturnType<typeof vi.fn<ProfilesRepository[K]>>;
} => ({
  findUserById: vi.fn(),
  findOwnProfileByUserId: vi.fn(),
  findProfileByUsername: vi.fn(),
  findPublicProfileWithOwnerByUsername: vi.fn(),
  searchPublicProfiles: vi.fn(),
  isUsernameTaken: vi.fn(),
  areClubMates: vi.fn(),
  createProfile: vi.fn(),
  updateProfile: vi.fn(),
  markCompletionRewardGranted: vi.fn(),
  isFollowingUser: vi.fn().mockResolvedValue(false),
  followUser: vi.fn(),
  unfollowUser: vi.fn(),
  getFollowCounts: vi.fn(),
  listFollowers: vi.fn(),
  listFollowing: vi.fn()
});

const createMockWalletService = () =>
  ({
    grantCredits: vi.fn()
  }) as unknown as WalletService & {
    grantCredits: ReturnType<typeof vi.fn>;
  };

describe("ProfilesService", () => {
  describe("createProfile", () => {
    it("creates an ACTIVE profile, trims fields, and falls back to request locale", async () => {
      const repo = createMockRepository();
      const expected = makeOwnProfile({ preferredLocale: "pt-BR" });

      repo.findUserById.mockResolvedValue({ userId: "user_1", hasProfile: false });
      repo.findProfileByUsername.mockResolvedValue(null);
      repo.createProfile.mockResolvedValue(expected);

      const service = new ProfilesService(repo);
      const result = await service.createProfile(
        "user_1",
        {
          username: "  hugo_tt  ",
          city: "  Rio de Janeiro ",
          state: " RJ ",
          country: " Brazil ",
          instagramUrl: " https://www.instagram.com/hugo_tt ",
          description: " Shakehand attacker "
        },
        "pt-BR"
      );

      expect(result).toEqual({
        ...expected,
        isPlayerCardComplete: false,
        coinsAwardedNow: 0
      });
      expect(repo.findProfileByUsername).toHaveBeenCalledWith("hugo_tt");
      expect(repo.createProfile).toHaveBeenCalledWith(
        "user_1",
        expect.objectContaining({
          username: "hugo_tt",
          city: "Rio de Janeiro",
          state: "RJ",
          country: "Brazil",
          instagramUrl: "https://www.instagram.com/hugo_tt",
          description: "Shakehand attacker",
          preferredLocale: "pt-BR",
          status: "ACTIVE",
          visibility: "PUBLIC"
        })
      );
    });

    it("preserves explicit preferredLocale and handles omitted optional fields", async () => {
      const repo = createMockRepository();
      const expected = makeOwnProfile({
        city: null,
        state: null,
        instagramUrl: null,
        description: null,
        preferredLocale: "en"
      });

      repo.findUserById.mockResolvedValue({ userId: "user_1", hasProfile: false });
      repo.findProfileByUsername.mockResolvedValue(null);
      repo.createProfile.mockResolvedValue(expected);

      const service = new ProfilesService(repo);
      await service.createProfile(
        "user_1",
        {
          username: "hugo_tt",
          country: "Brazil",
          preferredLocale: "en"
        },
        "pt-BR"
      );

      expect(repo.createProfile).toHaveBeenCalledWith(
        "user_1",
        expect.objectContaining({
          username: "hugo_tt",
          city: undefined,
          state: undefined,
          country: "Brazil",
          instagramUrl: undefined,
          description: undefined,
          preferredLocale: "en",
          status: "ACTIVE"
        })
      );
    });

    it("normalizes @handle instagram inputs to canonical https://www.instagram.com URLs", async () => {
      const repo = createMockRepository();
      const expected = makeOwnProfile({
        instagramUrl: "https://www.instagram.com/hugo_tt"
      });

      repo.findUserById.mockResolvedValue({ userId: "user_1", hasProfile: false });
      repo.findProfileByUsername.mockResolvedValue(null);
      repo.createProfile.mockResolvedValue(expected);

      const service = new ProfilesService(repo);
      await service.createProfile(
        "user_1",
        {
          username: "hugo_tt",
          country: "Brazil",
          instagramUrl: " @hugo_tt "
        },
        "en"
      );

      expect(repo.createProfile).toHaveBeenCalledWith(
        "user_1",
        expect.objectContaining({
          instagramUrl: "https://www.instagram.com/hugo_tt"
        })
      );
    });

    it("throws 404 PROFILE_OWNER_NOT_FOUND when user does not exist", async () => {
      const repo = createMockRepository();
      repo.findUserById.mockResolvedValue(null);

      const service = new ProfilesService(repo);

      await expect(
        service.createProfile(
          "missing_user",
          { username: "hugo_tt", country: "Brazil" },
          "en"
        )
      ).rejects.toMatchObject({
        code: "PROFILE_OWNER_NOT_FOUND",
        messageKey: "errors.profiles.owner_not_found",
        statusCode: 404
      });
      expect(repo.createProfile).not.toHaveBeenCalled();
    });

    it("throws 409 PROFILE_ALREADY_EXISTS when user already has a profile", async () => {
      const repo = createMockRepository();
      repo.findUserById.mockResolvedValue({ userId: "user_1", hasProfile: true });

      const service = new ProfilesService(repo);

      await expect(
        service.createProfile(
          "user_1",
          { username: "hugo_tt", country: "Brazil" },
          "en"
        )
      ).rejects.toMatchObject({
        code: "PROFILE_ALREADY_EXISTS",
        messageKey: "errors.profiles.profile_already_exists",
        statusCode: 409
      });
      expect(repo.createProfile).not.toHaveBeenCalled();
    });

    it("throws 409 PROFILE_USERNAME_ALREADY_EXISTS on username collision", async () => {
      const repo = createMockRepository();
      repo.findUserById.mockResolvedValue({ userId: "user_2", hasProfile: false });
      repo.findProfileByUsername.mockResolvedValue(makeOwnProfile({ userId: "user_1" }));

      const service = new ProfilesService(repo);

      await expect(
        service.createProfile(
          "user_2",
          { username: "hugo_tt", country: "Brazil" },
          "en"
        )
      ).rejects.toMatchObject({
        code: "PROFILE_USERNAME_ALREADY_EXISTS",
        messageKey: "errors.profiles.username_conflict",
        statusCode: 409
      });
      expect(repo.createProfile).not.toHaveBeenCalled();
    });
  });

  describe("updateOwnProfile", () => {
    it("activates a PENDING profile, trims strings, and preserves explicit null clears", async () => {
      const repo = createMockRepository();
      const current = makeOwnProfile({ status: "PENDING" });
      const updated = makeOwnProfile({
        status: "ACTIVE",
        city: null,
        country: "Portugal",
        description: "Updated bio"
      });

      repo.findOwnProfileByUserId.mockResolvedValue(current);
      repo.updateProfile.mockResolvedValue(updated);

      const service = new ProfilesService(repo);
      const result = await service.updateOwnProfile("user_1", {
        city: null,
        state: " Lisbon ",
        country: " Portugal ",
        instagramUrl: null,
        description: " Updated bio "
      });

      expect(result).toEqual({
        ...updated,
        isPlayerCardComplete: false,
        coinsAwardedNow: 0
      });
      expect(repo.findProfileByUsername).not.toHaveBeenCalled();
      expect(repo.updateProfile).toHaveBeenCalledWith(
        "user_1",
        expect.objectContaining({
          username: undefined,
          city: null,
          state: "Lisbon",
          country: "Portugal",
          instagramUrl: null,
          description: "Updated bio",
          status: "ACTIVE"
        })
      );
    });

    it("does not re-set status when profile is already ACTIVE and skips conflict check when username is unchanged", async () => {
      const repo = createMockRepository();
      const current = makeOwnProfile({ status: "ACTIVE", username: "hugo_tt" });
      repo.findOwnProfileByUserId.mockResolvedValue(current);
      repo.updateProfile.mockResolvedValue(current);

      const service = new ProfilesService(repo);
      await service.updateOwnProfile("user_1", {
        username: " hugo_tt ",
        description: "Same handle"
      });

      expect(repo.findProfileByUsername).not.toHaveBeenCalled();
      expect(repo.updateProfile).toHaveBeenCalledWith(
        "user_1",
        expect.objectContaining({
          username: "hugo_tt",
          description: "Same handle",
          status: undefined
        })
      );
    });

    it("updates username when new handle is available", async () => {
      const repo = createMockRepository();
      const current = makeOwnProfile({ username: "hugo_tt" });
      const updated = makeOwnProfile({ username: "calderano_br" });

      repo.findOwnProfileByUserId.mockResolvedValue(current);
      repo.findProfileByUsername.mockResolvedValue(null);
      repo.updateProfile.mockResolvedValue(updated);

      const service = new ProfilesService(repo);
      const result = await service.updateOwnProfile("user_1", {
        username: "calderano_br"
      });

      expect(result.username).toBe("calderano_br");
      expect(repo.findProfileByUsername).toHaveBeenCalledWith("calderano_br");
    });

    it("throws 404 PROFILE_NOT_FOUND when caller has no profile", async () => {
      const repo = createMockRepository();
      repo.findOwnProfileByUserId.mockResolvedValue(null);

      const service = new ProfilesService(repo);

      await expect(
        service.updateOwnProfile("user_1", { country: "Japan" })
      ).rejects.toMatchObject({
        code: "PROFILE_NOT_FOUND",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 404
      });
    });

    it("throws 409 PROFILE_USERNAME_ALREADY_EXISTS when updating to another user's username", async () => {
      const repo = createMockRepository();
      repo.findOwnProfileByUserId.mockResolvedValue(
        makeOwnProfile({ userId: "user_1", username: "old_handle" })
      );
      repo.findProfileByUsername.mockResolvedValue(
        makeOwnProfile({ userId: "user_2", username: "taken_handle" })
      );

      const service = new ProfilesService(repo);

      await expect(
        service.updateOwnProfile("user_1", { username: "taken_handle" })
      ).rejects.toMatchObject({
        code: "PROFILE_USERNAME_ALREADY_EXISTS",
        messageKey: "errors.profiles.username_conflict",
        statusCode: 409
      });
      expect(repo.updateProfile).not.toHaveBeenCalled();
    });

    it("grants 500 coins once when player card is completed and skips duplicate grant later", async () => {
      const repo = createMockRepository();
      const wallet = createMockWalletService();

      const completed = makeOwnProfile({
        gripStyle: "SHAKEHAND",
        dominantHand: "RIGHT",
        playStyle: "OFFENSIVE",
        category: "Absoluto",
        hasNoRating: true,
        isPlayerCardComplete: true,
        completionRewardGrantedAt: null
      });
      const marked = { ...completed, completionRewardGrantedAt: now };

      repo.findOwnProfileByUserId.mockResolvedValue(makeOwnProfile());
      repo.updateProfile.mockResolvedValue(completed);
      wallet.grantCredits.mockResolvedValue({
        wallet: { userId: "user_1", balance: 500, currency: "COINS", updatedAt: now },
        entry: {
          id: "le_1",
          walletId: "w_1",
          type: "CREDIT",
          amount: 500,
          referenceType: "PROFILE_COMPLETION_REWARD",
          referenceId: "profile-completion:user_1",
          description: "Completed player card reward",
          createdAt: now
        },
        alreadyProcessed: false
      });
      repo.markCompletionRewardGranted.mockResolvedValue(marked);

      const service = new ProfilesService(repo, wallet);
      const firstResult = await service.updateOwnProfile("user_1", {
        gripStyle: "SHAKEHAND",
        dominantHand: "RIGHT",
        playStyle: "OFFENSIVE",
        category: "Absoluto",
        hasNoRating: true
      });

      expect(wallet.grantCredits).toHaveBeenCalledWith(
        "user_1",
        500,
        "PROFILE_COMPLETION_REWARD",
        "profile-completion:user_1",
        "Completed player card reward"
      );
      expect(repo.markCompletionRewardGranted).toHaveBeenCalledWith(
        "user_1",
        expect.any(Date)
      );
      expect(firstResult.coinsAwardedNow).toBe(500);

      // Subsequent save when already rewarded does not call grantCredits again
      wallet.grantCredits.mockClear();
      repo.markCompletionRewardGranted.mockClear();
      repo.findOwnProfileByUserId.mockResolvedValue(marked);
      repo.updateProfile.mockResolvedValue(marked);

      const secondResult = await service.updateOwnProfile("user_1", {
        category: "Senior"
      });
      expect(wallet.grantCredits).not.toHaveBeenCalled();
      expect(repo.markCompletionRewardGranted).not.toHaveBeenCalled();
      expect(secondResult.coinsAwardedNow).toBe(0);
    });
  });

  describe("getOwnProfile", () => {
    it("returns own profile when found", async () => {
      const repo = createMockRepository();
      const own = makeOwnProfile();
      repo.findOwnProfileByUserId.mockResolvedValue(own);

      const service = new ProfilesService(repo);
      await expect(service.getOwnProfile("user_1")).resolves.toEqual(own);
    });

    it("throws 404 PROFILE_NOT_FOUND when missing", async () => {
      const repo = createMockRepository();
      repo.findOwnProfileByUserId.mockResolvedValue(null);

      const service = new ProfilesService(repo);
      await expect(service.getOwnProfile("user_1")).rejects.toBeInstanceOf(AppError);
      await expect(service.getOwnProfile("user_1")).rejects.toMatchObject({
        code: "PROFILE_NOT_FOUND",
        statusCode: 404
      });
    });
  });

  describe("getPublicProfileByUsername", () => {
    it("returns privacy-safe public profile without internal fields", async () => {
      const repo = createMockRepository();
      const publicProfile = makePublicProfile();
      repo.findPublicProfileWithOwnerByUsername.mockResolvedValue(
        makePublicProfileWithOwner(publicProfile)
      );

      const service = new ProfilesService(repo);
      const result = await service.getPublicProfileByUsername("hugo_tt");

      expect(result).toEqual(publicProfile);
      expect(result).not.toHaveProperty("userId");
      expect(result).not.toHaveProperty("preferredLocale");
      expect(result).not.toHaveProperty("status");
    });

    it("enforces CLUB_MATES visibility for non-club-mates and allows active club mates and owners", async () => {
      const repo = createMockRepository();
      const clubOnly = makePublicProfileWithOwner({
        userId: "user_owner",
        visibility: "CLUB_MATES"
      });
      repo.findPublicProfileWithOwnerByUsername.mockResolvedValue(clubOnly);
      repo.areClubMates.mockResolvedValue(false);

      const service = new ProfilesService(repo);

      await expect(
        service.getPublicProfileByUsername("hugo_tt")
      ).rejects.toMatchObject({
        code: "PROFILE_CLUB_MATES_ONLY",
        statusCode: 403
      });

      await expect(
        service.getPublicProfileByUsername("hugo_tt", { userId: "user_stranger" })
      ).rejects.toMatchObject({
        code: "PROFILE_CLUB_MATES_ONLY",
        statusCode: 403
      });

      repo.areClubMates.mockResolvedValue(true);
      await expect(
        service.getPublicProfileByUsername("hugo_tt", { userId: "user_mate" })
      ).resolves.toMatchObject({ username: "hugo_tt", visibility: "CLUB_MATES" });

      repo.areClubMates.mockResolvedValue(false);
      await expect(
        service.getPublicProfileByUsername("hugo_tt", { userId: "user_owner" })
      ).resolves.toMatchObject({ username: "hugo_tt" });
    });

    it("throws 404 PROFILE_NOT_FOUND when profile does not exist or is not active", async () => {
      const repo = createMockRepository();
      repo.findPublicProfileWithOwnerByUsername.mockResolvedValue(null);

      const service = new ProfilesService(repo);
      await expect(
        service.getPublicProfileByUsername("hidden_player")
      ).rejects.toMatchObject({
        code: "PROFILE_NOT_FOUND",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 404
      });
    });
  });

  describe("checkUsernameAvailability", () => {
    it("distinguishes taken handles from caller's current handle", async () => {
      const repo = createMockRepository();
      const service = new ProfilesService(repo);

      repo.isUsernameTaken.mockResolvedValue({ taken: false, ownerUserId: null });
      await expect(
        service.checkUsernameAvailability("new_handle", "user_1")
      ).resolves.toEqual({
        username: "new_handle",
        available: true,
        isCurrent: false
      });

      repo.isUsernameTaken.mockResolvedValue({ taken: true, ownerUserId: "user_1" });
      await expect(
        service.checkUsernameAvailability("my_handle", "user_1")
      ).resolves.toEqual({
        username: "my_handle",
        available: true,
        isCurrent: true
      });

      repo.isUsernameTaken.mockResolvedValue({ taken: true, ownerUserId: "user_2" });
      await expect(
        service.checkUsernameAvailability("taken_handle", "user_1")
      ).resolves.toEqual({
        username: "taken_handle",
        available: false,
        isCurrent: false
      });
    });
  });

  describe("follow system", () => {
    it("allows following/unfollowing another visible player, rejects self-follow, and allows removing a follower", async () => {
      const repo = createMockRepository();
      const target = makePublicProfileWithOwner({
        userId: "user_2",
        username: "bruna_tt"
      });
      repo.findPublicProfileWithOwnerByUsername.mockResolvedValue(target);
      repo.followUser.mockResolvedValue({ followersCount: 1, followingCount: 0 });
      repo.findProfileByUsername.mockResolvedValue(
        makeOwnProfile({ userId: "user_2", username: "bruna_tt" })
      );
      repo.unfollowUser.mockResolvedValue({ followersCount: 0, followingCount: 0 });

      const service = new ProfilesService(repo);

      await expect(
        service.followProfile("bruna_tt", { userId: "user_2" })
      ).rejects.toMatchObject({
        code: "CANNOT_FOLLOW_SELF",
        statusCode: 400
      });

      await expect(
        service.followProfile("bruna_tt", { userId: "user_1" })
      ).resolves.toEqual({
        following: true,
        followersCount: 1,
        followingCount: 0
      });
      expect(repo.followUser).toHaveBeenCalledWith("user_1", "user_2");

      await expect(
        service.unfollowProfile("bruna_tt", "user_1")
      ).resolves.toEqual({
        following: false,
        followersCount: 0,
        followingCount: 0
      });
      expect(repo.unfollowUser).toHaveBeenCalledWith("user_1", "user_2");

      await expect(
        service.removeFollower("bruna_tt", "user_1")
      ).resolves.toEqual({
        removed: true,
        followersCount: 0,
        followingCount: 0
      });
      expect(repo.unfollowUser).toHaveBeenCalledWith("user_2", "user_1");
    });
  });

  describe("fullName persistence", () => {
    it("passes trimmed fullName on createProfile and updateOwnProfile", async () => {
      const repo = createMockRepository();
      repo.findUserById.mockResolvedValue({ userId: "user_1", hasProfile: false });
      repo.findProfileByUsername.mockResolvedValue(null);
      repo.createProfile.mockResolvedValue(
        makeOwnProfile({ fullName: "Micael Silva" })
      );

      const service = new ProfilesService(repo);
      await service.createProfile(
        "user_1",
        {
          username: "micael_tt",
          fullName: "  Micael Silva  ",
          country: "Brazil"
        },
        "en"
      );

      expect(repo.createProfile).toHaveBeenCalledWith(
        "user_1",
        expect.objectContaining({
          username: "micael_tt",
          fullName: "Micael Silva"
        })
      );

      repo.findOwnProfileByUserId.mockResolvedValue(
        makeOwnProfile({ username: "micael_tt", fullName: "Micael Silva" })
      );
      repo.updateProfile.mockResolvedValue(
        makeOwnProfile({ username: "micael_tt", fullName: "Micael Updated" })
      );

      await service.updateOwnProfile("user_1", {
        fullName: "  Micael Updated  "
      });

      expect(repo.updateProfile).toHaveBeenCalledWith(
        "user_1",
        expect.objectContaining({
          fullName: "Micael Updated"
        })
      );
    });
  });

  describe("searchPublicProfiles", () => {
    it("forwards requesterUserId only when excludeSelf is true", async () => {
      const repo = createMockRepository();
      const emptyResponse = {
        items: [],
        pagination: { page: 1, limit: 24, total: 0, totalPages: 0 }
      };
      repo.searchPublicProfiles.mockResolvedValue(emptyResponse);

      const service = new ProfilesService(repo);

      await service.searchPublicProfiles(
        { page: 1, limit: 24, excludeSelf: true },
        "user_1"
      );
      expect(repo.searchPublicProfiles).toHaveBeenLastCalledWith(
        { page: 1, limit: 24, excludeSelf: true },
        "user_1"
      );

      await service.searchPublicProfiles({ page: 1, limit: 24 }, "user_1");
      expect(repo.searchPublicProfiles).toHaveBeenLastCalledWith(
        { page: 1, limit: 24 },
        undefined
      );
    });
  });
});
