import type { z } from "zod";
import type {
  createProfileBodySchema,
  profileAuthenticatedHeadersSchema,
  profileRatingInputSchema,
  profileResultInputSchema,
  publicProfileParamsSchema,
  searchProfilesQuerySchema,
  updateProfileBodySchema,
  usernameAvailabilityQuerySchema
} from "./profiles.schemas.js";

export const PROFILE_STATUSES = ["PENDING", "ACTIVE"] as const;
export type ProfileStatus = (typeof PROFILE_STATUSES)[number];

export const PROFILE_VISIBILITIES = ["PUBLIC", "CLUB_MATES"] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export const GRIP_STYLES = [
  "SHAKEHAND",
  "PENHOLD_CHINESE",
  "PENHOLD_JAPANESE"
] as const;
export type GripStyle = (typeof GRIP_STYLES)[number];

export const DOMINANT_HANDS = ["RIGHT", "LEFT", "AMBIDEXTROUS"] as const;
export type DominantHand = (typeof DOMINANT_HANDS)[number];

export const PLAY_STYLES = ["OFFENSIVE", "ALLROUND", "DEFENSIVE"] as const;
export type PlayStyle = (typeof PLAY_STYLES)[number];

export const RATING_SYSTEMS = [
  "CBTM",
  "ITTF",
  "RATINGS_CENTRAL",
  "USATT",
  "TTR",
  "OTHER"
] as const;
export type RatingSystem = (typeof RATING_SYSTEMS)[number];

export const RESULT_PLACEMENTS = [
  "CHAMPION",
  "FINALIST",
  "THIRD_PLACE",
  "SEMIFINALIST",
  "QUARTERFINALIST",
  "ROUND_OF_16",
  "PARTICIPANT"
] as const;
export type ResultPlacement = (typeof RESULT_PLACEMENTS)[number];

export const PROFILE_COMPLETION_REWARD_COINS = 500;

export type ProfileRatingInput = z.infer<typeof profileRatingInputSchema>;
export type ProfileResultInput = z.infer<typeof profileResultInputSchema>;
export type CreateProfileInput = z.infer<typeof createProfileBodySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileBodySchema>;
export type PublicProfileParams = z.infer<typeof publicProfileParamsSchema>;
export type SearchPublicProfilesQuery = z.infer<typeof searchProfilesQuerySchema>;
export type UsernameAvailabilityQuery = z.infer<typeof usernameAvailabilityQuerySchema>;

export type ProfileAuthenticatedHeaders = z.infer<
  typeof profileAuthenticatedHeadersSchema
>;

export type ProfileRatingRecord = {
  id: string;
  system: RatingSystem;
  customSystemName: string | null;
  points: number;
};

export type ProfileResultRecord = {
  id: string;
  placement: ResultPlacement;
  tournamentName: string;
  category: string | null;
  year: number;
  count: number;
};

export type OwnProfile = {
  userId: string;
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
  city: string | null;
  state: string | null;
  country: string;
  instagramUrl: string | null;
  description: string | null;
  preferredLocale: string;
  status: ProfileStatus;
  visibility: ProfileVisibility;
  gripStyle: GripStyle | null;
  dominantHand: DominantHand | null;
  playStyle: PlayStyle | null;
  category: string | null;
  hasNoRating: boolean;
  autoImportTournamentResults: boolean;
  showClubsOnProfile: boolean;
  ratings: ProfileRatingRecord[];
  bestResults: ProfileResultRecord[];
  completionRewardGrantedAt: Date | null;
  isPlayerCardComplete: boolean;
  followersCount: number;
  followingCount: number;
  coinsAwardedNow?: number | undefined;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicProfile = {
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
  city: string | null;
  state: string | null;
  country: string;
  instagramUrl: string | null;
  description: string | null;
  visibility: ProfileVisibility;
  gripStyle: GripStyle | null;
  dominantHand: DominantHand | null;
  playStyle: PlayStyle | null;
  category: string | null;
  hasNoRating: boolean;
  ratings: ProfileRatingRecord[];
  bestResults: ProfileResultRecord[];
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicProfileWithOwner = Omit<PublicProfile, "isFollowing"> & {
  userId: string;
  autoImportTournamentResults?: boolean | undefined;
  showClubsOnProfile?: boolean | undefined;
};

export type FollowListItem = {
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
  isFollowing: boolean;
  isSelf: boolean;
  followedAt: Date;
};

export type FollowListResponse = {
  items: FollowListItem[];
  total: number;
};

export type FollowMutationResponse = {
  following: boolean;
  followersCount: number;
  followingCount: number;
};

export type RemoveFollowerResponse = {
  removed: boolean;
  followersCount: number;
  followingCount: number;
};

export type PublicProfileDirectoryItem = {
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
  city: string | null;
  state: string | null;
  country: string;
  gripStyle: GripStyle | null;
  dominantHand: DominantHand | null;
  playStyle: PlayStyle | null;
  category: string | null;
  hasNoRating: boolean;
  ratings: ProfileRatingRecord[];
  topResult: ProfileResultRecord | null;
};

export type SearchPublicProfilesResponse = {
  items: PublicProfileDirectoryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type UsernameAvailabilityResponse = {
  username: string;
  available: boolean;
  isCurrent: boolean;
};

export type ProfileUserRecord = {
  userId: string;
  hasProfile: boolean;
};

export type CreateProfileRepositoryInput = {
  username: string;
  fullName?: string | null | undefined;
  city?: string | undefined;
  state?: string | undefined;
  country: string;
  instagramUrl?: string | undefined;
  description?: string | undefined;
  preferredLocale: string;
  status: ProfileStatus;
  visibility: ProfileVisibility;
  gripStyle?: GripStyle | null | undefined;
  dominantHand?: DominantHand | null | undefined;
  playStyle?: PlayStyle | null | undefined;
  category?: string | null | undefined;
  hasNoRating?: boolean | undefined;
  autoImportTournamentResults?: boolean | undefined;
  showClubsOnProfile?: boolean | undefined;
  ratings?: ProfileRatingInput[] | undefined;
  bestResults?: ProfileResultInput[] | undefined;
};

export type UpdateProfileRepositoryInput = {
  username?: string | undefined;
  fullName?: string | null | undefined;
  city?: string | null | undefined;
  state?: string | null | undefined;
  country?: string | undefined;
  instagramUrl?: string | null | undefined;
  description?: string | null | undefined;
  preferredLocale?: string | undefined;
  status?: ProfileStatus | undefined;
  visibility?: ProfileVisibility | undefined;
  gripStyle?: GripStyle | null | undefined;
  dominantHand?: DominantHand | null | undefined;
  playStyle?: PlayStyle | null | undefined;
  category?: string | null | undefined;
  hasNoRating?: boolean | undefined;
  autoImportTournamentResults?: boolean | undefined;
  showClubsOnProfile?: boolean | undefined;
  ratings?: ProfileRatingInput[] | undefined;
  bestResults?: ProfileResultInput[] | undefined;
};

export interface ProfilesRepository {
  findUserById(userId: string): Promise<ProfileUserRecord | null>;
  findOwnProfileByUserId(userId: string): Promise<OwnProfile | null>;
  findProfileByUsername(username: string): Promise<OwnProfile | null>;
  findPublicProfileWithOwnerByUsername(
    username: string
  ): Promise<PublicProfileWithOwner | null>;
  searchPublicProfiles(
    query: SearchPublicProfilesQuery,
    excludeUserId?: string
  ): Promise<SearchPublicProfilesResponse>;
  isUsernameTaken(
    username: string
  ): Promise<{ taken: boolean; ownerUserId: string | null }>;
  areClubMates(userIdA: string, userIdB: string): Promise<boolean>;
  createProfile(
    userId: string,
    input: CreateProfileRepositoryInput
  ): Promise<OwnProfile>;
  updateProfile(
    userId: string,
    input: UpdateProfileRepositoryInput
  ): Promise<OwnProfile>;
  markCompletionRewardGranted(
    userId: string,
    grantedAt: Date
  ): Promise<OwnProfile>;
  isFollowingUser(followerId: string, followingId: string): Promise<boolean>;
  followUser(
    followerId: string,
    followingId: string
  ): Promise<{ followersCount: number; followingCount: number }>;
  unfollowUser(
    followerId: string,
    followingId: string
  ): Promise<{ followersCount: number; followingCount: number }>;
  getFollowCounts(
    userId: string
  ): Promise<{ followersCount: number; followingCount: number }>;
  listFollowers(
    targetUserId: string,
    requesterUserId?: string
  ): Promise<FollowListResponse>;
  listFollowing(
    targetUserId: string,
    requesterUserId?: string
  ): Promise<FollowListResponse>;
}
