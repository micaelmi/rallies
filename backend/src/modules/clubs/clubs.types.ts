import type { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  changeClubPlanBodySchema,
  clubDetailResponseSchema,
  clubMemberViewSchema,
  clubSummarySchema,
  createClubRequestSchema,
  ownedClubsResponseSchema,
  searchClubsQuerySchema,
  searchClubsResponseSchema,
  updateClubBodySchema,
  updateClubMemberBodySchema
} from "./clubs.schemas.js";

export const CLUB_STATUSES = ["ACTIVE", "INACTIVE", "ARCHIVED"] as const;
export type ClubStatus = (typeof CLUB_STATUSES)[number];

export const CLUB_TIERS = ["FREE", "STANDARD", "SUPER"] as const;
export type ClubTier = (typeof CLUB_TIERS)[number];

export const CLUB_TIER_CONFIG: Record<
  ClubTier,
  { maxMembers: number; monthlyCoinCost: number; extraVisibility: boolean }
> = {
  FREE: { maxMembers: 5, monthlyCoinCost: 0, extraVisibility: false },
  STANDARD: { maxMembers: 35, monthlyCoinCost: 250, extraVisibility: false },
  SUPER: { maxMembers: 150, monthlyCoinCost: 600, extraVisibility: true }
};

export const CLUB_MEMBER_ROLES = ["OWNER", "ADMIN", "MEMBER"] as const;
export type ClubMemberRole = (typeof CLUB_MEMBER_ROLES)[number];

export const CLUB_MEMBER_STATUSES = [
  "ACTIVE",
  "INVITED",
  "REQUESTED",
  "REMOVED"
] as const;
export type ClubMemberStatus = (typeof CLUB_MEMBER_STATUSES)[number];

export const CLUB_MEMBERSHIP_ACTIONS = ["ACCEPT", "REJECT", "REMOVE"] as const;
export type ClubMembershipAction = (typeof CLUB_MEMBERSHIP_ACTIONS)[number];

export class UnauthorizedClubActionError extends AppError {
  public constructor(details?: Record<string, unknown>) {
    super({
      code: "UNAUTHORIZED_CLUB_ACTION",
      messageKey: "errors.clubs.unauthorized_action",
      statusCode: 403,
      ...(details ? { details } : {})
    });
    this.name = "UnauthorizedClubActionError";
  }
}

export class ClubNotFoundError extends AppError {
  public constructor(clubId: string) {
    super({
      code: "CLUB_NOT_FOUND",
      messageKey: "errors.clubs.not_found",
      statusCode: 404,
      details: { clubId }
    });
    this.name = "ClubNotFoundError";
  }
}

export class ClubMemberLimitReachedError extends AppError {
  public constructor(clubId: string, maxMembers: number) {
    super({
      code: "CLUB_MEMBER_LIMIT_REACHED",
      messageKey: "errors.clubs.member_limit_reached",
      statusCode: 409,
      details: { clubId, maxMembers }
    });
    this.name = "ClubMemberLimitReachedError";
  }
}

export type CreateClubInput = z.infer<typeof createClubRequestSchema>;
export type SearchClubsFilters = z.infer<typeof searchClubsQuerySchema>;
export type UpdateClubInput = z.infer<typeof updateClubBodySchema>;
export type ChangeClubPlanInput = z.infer<typeof changeClubPlanBodySchema>;
export type UpdateClubMemberInput = z.infer<typeof updateClubMemberBodySchema>;

export type ClubSummary = z.infer<typeof clubSummarySchema>;
export type ClubMemberView = z.infer<typeof clubMemberViewSchema>;
export type ClubDetailResponse = z.infer<typeof clubDetailResponseSchema>;
export type SearchClubsResponse = z.infer<typeof searchClubsResponseSchema>;
export type OwnedClubsResponse = z.infer<typeof ownedClubsResponseSchema>;

export type MyClubMembershipSummary = ClubSummary & {
  myRole: ClubMemberRole;
  joinedAt: Date | null;
};

export type MyClubMembershipsResponse = {
  items: MyClubMembershipSummary[];
};

export type ProfileClubMembershipView = {
  clubId: string;
  clubSlug: string;
  clubName: string;
  clubLogoUrl: string | null;
  city: string | null;
  state: string | null;
  country: string;
  role: ClubMemberRole;
  joinedAt: Date | null;
  showOnProfile: boolean;
};

export type ProfileClubsResponse = {
  username: string;
  showClubsOnProfile: boolean;
  canManageVisibility: boolean;
  items: ProfileClubMembershipView[];
};

export interface ClubProfilesLookup {
  resolveVisibleProfileOwnerByUsername(
    username: string,
    requester?: {
      userId?: string | undefined;
      role?: "USER" | "PLATFORM_ADMIN" | undefined;
    }
  ): Promise<{
    userId: string;
    username: string;
    showClubsOnProfile?: boolean | undefined;
  }>;
}

export type CreateClubPersistenceInput = Omit<
  CreateClubInput,
  "idempotencyKey" | "slug" | "tier"
> & {
  slug: string;
  tier: ClubTier;
  maxMembers: number;
  monthlyCoinCost: number;
  lastBilledAt: Date | null;
  nextBillingAt: Date | null;
  billingCycleKey: string | null;
};

export type UpdateClubPersistenceInput = Omit<UpdateClubInput, "idempotencyKey"> & {
  pendingTier?: ClubTier | null | undefined;
  monthlyCoinCost?: number | undefined;
  lastBilledAt?: Date | null | undefined;
  nextBillingAt?: Date | null | undefined;
  billingCycleKey?: string | null | undefined;
};

export type DueRenewalClubRecord = {
  id: string;
  name: string;
  ownerId: string;
  tier: ClubTier;
  pendingTier: ClubTier | null;
  monthlyCoinCost: number;
  lastBilledAt: Date | null;
  nextBillingAt: Date | null;
  billingCycleKey: string | null;
};

export type PlanTransitionParams = {
  tier: ClubTier;
  maxMembers: number;
  monthlyCoinCost: number;
  pendingTier: ClubTier | null;
  lastBilledAt: Date | null;
  nextBillingAt: Date | null;
  billingCycleKey: string | null;
};

export type ProcessRenewalsResult = {
  processed: number;
  renewed: number;
  deactivated: number;
};

export interface ClubsRepository {
  createClub(
    ownerId: string,
    data: CreateClubPersistenceInput
  ): Promise<ClubDetailResponse>;
  findClubById(clubId: string): Promise<ClubDetailResponse | null>;
  listOwnedClubs(ownerId: string): Promise<ClubDetailResponse[]>;
  updateClub(
    clubId: string,
    data: UpdateClubPersistenceInput
  ): Promise<ClubDetailResponse>;
  deactivateClubAndRemoveMembers(
    clubId: string,
    nextStatus: "INACTIVE" | "ARCHIVED",
    extraData?: UpdateClubPersistenceInput
  ): Promise<ClubDetailResponse>;
  searchClubs(filters: SearchClubsFilters): Promise<SearchClubsResponse>;
  getClubMember(
    clubId: string,
    userId: string
  ): Promise<ClubMemberView | null>;
  upsertClubMember(
    clubId: string,
    userId: string,
    status: ClubMemberStatus,
    role: ClubMemberRole,
    joinedAt: Date | null
  ): Promise<ClubMemberView>;
  updateMemberStatus(
    clubId: string,
    userId: string,
    status: ClubMemberStatus,
    role: ClubMemberRole,
    joinedAt: Date | null
  ): Promise<ClubMemberView>;
  findDueRenewalClubs(now: Date): Promise<DueRenewalClubRecord[]>;
  ensureBillingCycleKey(clubId: string, billingCycleKey: string): Promise<void>;
  markClubRenewed(
    clubId: string,
    params: {
      lastBilledAt: Date;
      nextBillingAt: Date;
      billingCycleKey: string;
    }
  ): Promise<void>;
  applyPlanTransitionAndTrimMembers(
    clubId: string,
    params: PlanTransitionParams
  ): Promise<ClubDetailResponse>;
  listActiveProfileClubs(
    userId: string
  ): Promise<ProfileClubMembershipView[]>;
  updateMemberProfileVisibility(
    clubId: string,
    userId: string,
    showOnProfile: boolean
  ): Promise<ClubMemberView | null>;
  listMemberClubs(userId: string): Promise<MyClubMembershipSummary[]>;
}
