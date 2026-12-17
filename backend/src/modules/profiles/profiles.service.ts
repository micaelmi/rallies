import { AppError } from "../../shared/errors/app-error.js";
import type { NotificationsWriter } from "../notifications/notifications.types.js";
import type { WalletService } from "../wallet/wallet.service.js";
import { isProfileCardComplete } from "./profiles.repository.js";
import {
  PROFILE_COMPLETION_REWARD_COINS,
  type CreateProfileInput,
  type FollowListResponse,
  type FollowMutationResponse,
  type OwnProfile,
  type ProfilesRepository,
  type PublicProfile,
  type PublicProfileWithOwner,
  type RemoveFollowerResponse,
  type SearchPublicProfilesQuery,
  type SearchPublicProfilesResponse,
  type UpdateProfileInput,
  type UsernameAvailabilityResponse
} from "./profiles.types.js";

const trimOptional = (value?: string | null): string | null | undefined => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const normalizeInstagramUrl = (
  value?: string | null
): string | null | undefined => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const handle = trimmed.replace(/^@+/, "");
  return handle ? `https://www.instagram.com/${handle}` : null;
};

type RequesterActor = {
  userId?: string | undefined;
  role?: "USER" | "PLATFORM_ADMIN" | undefined;
};

export class ProfilesService {
  public constructor(
    private readonly profilesRepository: ProfilesRepository,
    private readonly walletService?: WalletService,
    private readonly notifications?: NotificationsWriter
  ) {}

  private async maybeGrantCompletionReward(
    profile: OwnProfile
  ): Promise<OwnProfile> {
    const complete = isProfileCardComplete(profile);

    if (
      !complete ||
      profile.completionRewardGrantedAt !== null ||
      !this.walletService
    ) {
      return {
        ...profile,
        isPlayerCardComplete: complete,
        coinsAwardedNow: 0
      };
    }

    const mutation = await this.walletService.grantCredits(
      profile.userId,
      PROFILE_COMPLETION_REWARD_COINS,
      "PROFILE_COMPLETION_REWARD",
      `profile-completion:${profile.userId}`,
      "Completed player card reward"
    );

    const marked = await this.profilesRepository.markCompletionRewardGranted(
      profile.userId,
      new Date()
    );

    return {
      ...marked,
      isPlayerCardComplete: true,
      coinsAwardedNow: mutation.alreadyProcessed
        ? 0
        : PROFILE_COMPLETION_REWARD_COINS
    };
  }

  private async assertCanViewProfile(
    profile: PublicProfileWithOwner,
    requester?: RequesterActor
  ): Promise<void> {
    if (profile.visibility !== "CLUB_MATES") {
      return;
    }

    const isOwner = Boolean(
      requester?.userId && requester.userId === profile.userId
    );
    const isAdmin = requester?.role === "PLATFORM_ADMIN";

    if (isOwner || isAdmin) {
      return;
    }

    const isClubMate = requester?.userId
      ? await this.profilesRepository.areClubMates(
          requester.userId,
          profile.userId
        )
      : false;

    if (!isClubMate) {
      throw new AppError({
        code: "PROFILE_CLUB_MATES_ONLY",
        messageKey: "errors.profiles.club_mates_only",
        statusCode: 403,
        details: { username: profile.username }
      });
    }
  }

  private async requireVisiblePublicProfile(
    username: string,
    requester?: RequesterActor
  ): Promise<PublicProfileWithOwner> {
    const profile =
      await this.profilesRepository.findPublicProfileWithOwnerByUsername(
        username
      );

    if (!profile) {
      throw new AppError({
        code: "PROFILE_NOT_FOUND",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 404,
        details: { username }
      });
    }

    await this.assertCanViewProfile(profile, requester);
    return profile;
  }

  public async createProfile(
    userId: string,
    input: CreateProfileInput,
    fallbackLocale: string
  ): Promise<OwnProfile> {
    const user = await this.profilesRepository.findUserById(userId);

    if (!user) {
      throw new AppError({
        code: "PROFILE_OWNER_NOT_FOUND",
        messageKey: "errors.profiles.owner_not_found",
        statusCode: 404,
        details: { userId }
      });
    }

    if (user.hasProfile) {
      throw new AppError({
        code: "PROFILE_ALREADY_EXISTS",
        messageKey: "errors.profiles.profile_already_exists",
        statusCode: 409,
        details: { userId }
      });
    }

    const trimmedUsername = input.username.trim();
    const existingProfile = await this.profilesRepository.findProfileByUsername(
      trimmedUsername
    );

    if (existingProfile) {
      throw new AppError({
        code: "PROFILE_USERNAME_ALREADY_EXISTS",
        messageKey: "errors.profiles.username_conflict",
        statusCode: 409,
        details: { username: trimmedUsername }
      });
    }

    const created = await this.profilesRepository.createProfile(userId, {
      ...input,
      username: trimmedUsername,
      fullName: trimOptional(input.fullName) ?? undefined,
      city: input.city ? input.city.trim() : undefined,
      state: input.state ? input.state.trim() : undefined,
      country: input.country.trim(),
      instagramUrl: normalizeInstagramUrl(input.instagramUrl) ?? undefined,
      description: input.description ? input.description.trim() : undefined,
      preferredLocale: input.preferredLocale ?? fallbackLocale,
      status: "ACTIVE",
      visibility: input.visibility ?? "PUBLIC",
      gripStyle: input.gripStyle ?? undefined,
      dominantHand: input.dominantHand ?? undefined,
      playStyle: input.playStyle ?? undefined,
      category: trimOptional(input.category) ?? undefined,
      hasNoRating: input.hasNoRating ?? false,
      ratings: input.hasNoRating ? [] : input.ratings,
      bestResults: input.bestResults
    });

    return this.maybeGrantCompletionReward(created);
  }

  private async applyProfileUpdate(
    currentProfile: OwnProfile,
    input: UpdateProfileInput
  ): Promise<OwnProfile> {
    const trimmedUsername =
      input.username !== undefined ? input.username.trim() : undefined;

    if (
      trimmedUsername !== undefined &&
      trimmedUsername !== currentProfile.username
    ) {
      const conflictingProfile =
        await this.profilesRepository.findProfileByUsername(trimmedUsername);

      if (
        conflictingProfile &&
        conflictingProfile.userId !== currentProfile.userId
      ) {
        throw new AppError({
          code: "PROFILE_USERNAME_ALREADY_EXISTS",
          messageKey: "errors.profiles.username_conflict",
          statusCode: 409,
          details: { username: trimmedUsername }
        });
      }
    }

    const updated = await this.profilesRepository.updateProfile(
      currentProfile.userId,
      {
        ...input,
        username: trimmedUsername,
        fullName: trimOptional(input.fullName),
        city: trimOptional(input.city),
        state: trimOptional(input.state),
        country: input.country !== undefined ? input.country.trim() : undefined,
        instagramUrl: normalizeInstagramUrl(input.instagramUrl),
        description: trimOptional(input.description),
        category: trimOptional(input.category),
        ratings: input.hasNoRating === true ? [] : input.ratings,
        status: currentProfile.status === "PENDING" ? "ACTIVE" : undefined
      }
    );

    return this.maybeGrantCompletionReward(updated);
  }

  public async updateOwnProfile(
    userId: string,
    input: UpdateProfileInput
  ): Promise<OwnProfile> {
    const currentProfile = await this.profilesRepository.findOwnProfileByUserId(
      userId
    );

    if (!currentProfile) {
      throw new AppError({
        code: "PROFILE_NOT_FOUND",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 404,
        details: { userId }
      });
    }

    return this.applyProfileUpdate(currentProfile, input);
  }

  public async updateProfileByUsername(
    targetUsername: string,
    input: UpdateProfileInput,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): Promise<OwnProfile> {
    const targetProfile = await this.profilesRepository.findProfileByUsername(
      targetUsername
    );

    if (!targetProfile) {
      throw new AppError({
        code: "PROFILE_NOT_FOUND",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 404,
        details: { username: targetUsername }
      });
    }

    if (
      targetProfile.userId !== actor.userId &&
      actor.role !== "PLATFORM_ADMIN"
    ) {
      throw new AppError({
        code: "UNAUTHORIZED_PROFILE_ACTION",
        messageKey: "errors.profiles.unauthorized_action",
        statusCode: 403,
        details: { username: targetUsername, actorUserId: actor.userId }
      });
    }

    return this.applyProfileUpdate(targetProfile, input);
  }

  public async getOwnProfile(userId: string): Promise<OwnProfile> {
    const profile = await this.profilesRepository.findOwnProfileByUserId(userId);

    if (!profile) {
      throw new AppError({
        code: "PROFILE_NOT_FOUND",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 404,
        details: { userId }
      });
    }

    return profile;
  }

  public async getPublicProfileByUsername(
    username: string,
    requester?: RequesterActor
  ): Promise<PublicProfile> {
    const profile = await this.requireVisiblePublicProfile(username, requester);

    const isFollowing =
      requester?.userId && requester.userId !== profile.userId
        ? await this.profilesRepository.isFollowingUser(
            requester.userId,
            profile.userId
          )
        : false;

    const {
      userId: _userId,
      autoImportTournamentResults: _autoImport,
      showClubsOnProfile: _showClubs,
      ...publicFields
    } = profile;
    return {
      ...publicFields,
      isFollowing
    };
  }

  public async searchPublicProfiles(
    query: SearchPublicProfilesQuery,
    requesterUserId?: string
  ): Promise<SearchPublicProfilesResponse> {
    const excludeUserId = query.excludeSelf ? requesterUserId : undefined;
    return this.profilesRepository.searchPublicProfiles(query, excludeUserId);
  }

  public async checkUsernameAvailability(
    username: string,
    requesterUserId?: string
  ): Promise<UsernameAvailabilityResponse> {
    const normalized = username.trim();
    const { taken, ownerUserId } =
      await this.profilesRepository.isUsernameTaken(normalized);
    const isCurrent = Boolean(requesterUserId && ownerUserId === requesterUserId);

    return {
      username: normalized,
      available: !taken || isCurrent,
      isCurrent
    };
  }

  public async followProfile(
    targetUsername: string,
    requester: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): Promise<FollowMutationResponse> {
    const target = await this.requireVisiblePublicProfile(
      targetUsername,
      requester
    );

    if (target.userId === requester.userId) {
      throw new AppError({
        code: "CANNOT_FOLLOW_SELF",
        messageKey: "errors.profiles.cannot_follow_self",
        statusCode: 400
      });
    }

    const counts = await this.profilesRepository.followUser(
      requester.userId,
      target.userId
    );

    await this.notifications?.emit({
      userId: target.userId,
      actorUserId: requester.userId,
      type: "NEW_FOLLOWER",
      actionStatus: "NONE",
      entityType: "USER_FOLLOW",
      entityId: requester.userId,
      dedupeKey: `follow:${requester.userId}->${target.userId}`,
      payload: {
        targetUsername: target.username
      }
    });

    return {
      following: true,
      ...counts
    };
  }

  public async unfollowProfile(
    targetUsername: string,
    requesterUserId: string
  ): Promise<FollowMutationResponse> {
    const target = await this.profilesRepository.findProfileByUsername(
      targetUsername
    );

    if (!target) {
      throw new AppError({
        code: "PROFILE_NOT_FOUND",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 404,
        details: { username: targetUsername }
      });
    }

    if (target.userId === requesterUserId) {
      throw new AppError({
        code: "CANNOT_FOLLOW_SELF",
        messageKey: "errors.profiles.cannot_follow_self",
        statusCode: 400
      });
    }

    const counts = await this.profilesRepository.unfollowUser(
      requesterUserId,
      target.userId
    );

    return {
      following: false,
      ...counts
    };
  }

  public async removeFollower(
    followerUsername: string,
    ownerUserId: string
  ): Promise<RemoveFollowerResponse> {
    const follower = await this.profilesRepository.findProfileByUsername(
      followerUsername
    );

    if (!follower) {
      throw new AppError({
        code: "PROFILE_NOT_FOUND",
        messageKey: "errors.profiles.profile_not_found",
        statusCode: 404,
        details: { username: followerUsername }
      });
    }

    const counts = await this.profilesRepository.unfollowUser(
      follower.userId,
      ownerUserId
    );

    return {
      removed: true,
      ...counts
    };
  }

  public async listProfileFollowers(
    targetUsername: string,
    requester?: RequesterActor
  ): Promise<FollowListResponse> {
    const target = await this.requireVisiblePublicProfile(
      targetUsername,
      requester
    );
    return this.profilesRepository.listFollowers(
      target.userId,
      requester?.userId
    );
  }

  public async listProfileFollowing(
    targetUsername: string,
    requester?: RequesterActor
  ): Promise<FollowListResponse> {
    const target = await this.requireVisiblePublicProfile(
      targetUsername,
      requester
    );
    return this.profilesRepository.listFollowing(
      target.userId,
      requester?.userId
    );
  }

  public async resolveProfileIdentityByUsername(username: string): Promise<{
    userId: string;
    username: string;
    fullName: string | null;
    avatarUrl: string | null;
    autoImportTournamentResults: boolean;
  } | null> {
    const clean = username.trim().replace(/^@+/, "");
    if (!clean) {
      return null;
    }

    let profile = await this.profilesRepository.findProfileByUsername(clean);
    if (!profile && clean.toLowerCase() !== clean) {
      profile = await this.profilesRepository.findProfileByUsername(
        clean.toLowerCase()
      );
    }
    if (!profile) {
      return null;
    }

    return {
      userId: profile.userId,
      username: profile.username,
      fullName: profile.fullName,
      avatarUrl: profile.avatarUrl,
      autoImportTournamentResults: profile.autoImportTournamentResults ?? true
    };
  }

  public async resolveProfileIdentityByUserId(userId: string): Promise<{
    userId: string;
    username: string;
    fullName: string | null;
  } | null> {
    const profile = await this.profilesRepository.findOwnProfileByUserId(userId);
    if (!profile) {
      return null;
    }

    return {
      userId: profile.userId,
      username: profile.username,
      fullName: profile.fullName
    };
  }

  public async resolveVisibleProfileOwnerByUsername(
    username: string,
    requester?: RequesterActor
  ): Promise<{
    userId: string;
    username: string;
    showClubsOnProfile: boolean;
    autoImportTournamentResults: boolean;
  }> {
    const clean = username.trim().replace(/^@+/, "");
    const profile = await this.requireVisiblePublicProfile(clean, requester);
    return {
      userId: profile.userId,
      username: profile.username,
      showClubsOnProfile: profile.showClubsOnProfile ?? true,
      autoImportTournamentResults: profile.autoImportTournamentResults ?? true
    };
  }
}
