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

export type ProfileRatingItem = {
  id?: string;
  system: RatingSystem;
  customSystemName?: string | null;
  points: number;
};

export type ProfileResultItem = {
  id?: string;
  placement: ResultPlacement;
  tournamentName: string;
  category?: string | null;
  year: number;
  count: number;
};

export type EditableProfileData = {
  username: string;
  fullName?: string | null;
  city: string | null;
  state: string | null;
  country: string;
  instagramUrl: string | null;
  description: string | null;
  preferredLocale?: string;
  visibility?: ProfileVisibility;
  gripStyle?: GripStyle | null;
  dominantHand?: DominantHand | null;
  playStyle?: PlayStyle | null;
  category?: string | null;
  hasNoRating?: boolean;
  autoImportTournamentResults?: boolean;
  showClubsOnProfile?: boolean;
  ratings?: ProfileRatingItem[];
  bestResults?: ProfileResultItem[];
};

export type OwnProfileData = EditableProfileData & {
  userId: string;
  fullName: string | null;
  avatarUrl: string | null;
  status: string;
  visibility: ProfileVisibility;
  gripStyle: GripStyle | null;
  dominantHand: DominantHand | null;
  playStyle: PlayStyle | null;
  category: string | null;
  hasNoRating: boolean;
  autoImportTournamentResults: boolean;
  showClubsOnProfile: boolean;
  ratings: ProfileRatingItem[];
  bestResults: ProfileResultItem[];
  completionRewardGrantedAt: string | null;
  isPlayerCardComplete: boolean;
  followersCount: number;
  followingCount: number;
  coinsAwardedNow?: number;
  createdAt: string;
  updatedAt: string;
};

export type PublicProfileData = {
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
  ratings: ProfileRatingItem[];
  bestResults: ProfileResultItem[];
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProfileClubMembershipView = {
  clubId: string;
  clubSlug: string;
  clubName: string;
  clubLogoUrl: string | null;
  city: string | null;
  state: string | null;
  country: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  joinedAt: string | null;
  showOnProfile: boolean;
};

export type ProfileClubsResponseView = {
  username: string;
  showClubsOnProfile: boolean;
  canManageVisibility: boolean;
  items: ProfileClubMembershipView[];
};

export type ProfileStandaloneTournamentResultView = {
  participantId: string;
  tournamentId: string;
  tournamentName: string;
  location: string | null;
  startsAt: string;
  tournamentStatus: "DRAFT" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  categoryId: string;
  categoryName: string;
  categoryCode: string;
  matchFormat: "SINGLES" | "DOUBLES";
  playerDisplayName: string;
  partnerDisplayName: string | null;
  finalPlacement: number | null;
  engineStatus: "SETUP" | "GROUPS_IN_PROGRESS" | "KNOCKOUT_IN_PROGRESS" | "COMPLETED";
  showOnProfile: boolean;
};

export type ProfileStandaloneTournamentResultsResponseView = {
  username: string;
  canManageVisibility: boolean;
  items: ProfileStandaloneTournamentResultView[];
};

export type FollowListItem = {
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
  isFollowing: boolean;
  isSelf: boolean;
  followedAt: string;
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
  ratings: ProfileRatingItem[];
  topResult: ProfileResultItem | null;
};

export const CATEGORY_PRESETS_BY_LOCALE: Record<"en" | "pt-BR", string[]> = {
  en: ["U11", "U13 M", "U13 F", "U15", "U19 M", "U19 F", "Senior", "Veteran", "Open"],
  "pt-BR": ["SUB-11", "SUB-13", "SUB-15", "SUB-19", "SUB-21", "Absoluto", "Sênior", "Veterano"]
};

export function formatBestResult(
  result: Pick<ProfileResultItem, "count" | "tournamentName" | "category" | "year">,
  placementLabel: string
): string {
  const countPrefix = result.count > 1 ? `${result.count}x ` : "";
  const categoryPart = result.category?.trim() ? ` ${result.category.trim()}` : "";
  return `${countPrefix}${placementLabel} ${result.tournamentName.trim()}${categoryPart}, ${result.year}`;
}

export function getMissingCompletionFields(profile: {
  username: string;
  country: string;
  gripStyle?: GripStyle | null;
  dominantHand?: DominantHand | null;
  playStyle?: PlayStyle | null;
  category?: string | null;
  hasNoRating?: boolean;
  ratings?: ProfileRatingItem[];
}): Array<"username" | "country" | "gripStyle" | "dominantHand" | "playStyle" | "category" | "rating"> {
  const missing: Array<
    "username" | "country" | "gripStyle" | "dominantHand" | "playStyle" | "category" | "rating"
  > = [];

  if (!profile.username.trim()) missing.push("username");
  if (!profile.country.trim()) missing.push("country");
  if (!profile.gripStyle) missing.push("gripStyle");
  if (!profile.dominantHand) missing.push("dominantHand");
  if (!profile.playStyle) missing.push("playStyle");
  if (!profile.category?.trim()) missing.push("category");
  if (!profile.hasNoRating && (profile.ratings?.length ?? 0) === 0) missing.push("rating");

  return missing;
}
