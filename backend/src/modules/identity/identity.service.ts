import { AppError } from "../../shared/errors/app-error.js";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import type {
  ClerkProfileFieldsUpdate,
  ClerkSyncUserInput,
  CreateIdentityProfileInput,
  IdentityProfileListQuery,
  IdentityRepository,
  SyncCurrentIdentityInput,
  UpdateIdentityProfileInput
} from "./identity.types.js";

export type ClerkUserSyncProfile = {
  email: string | null;
  firstName?: string | null | undefined;
  lastName?: string | null | undefined;
  fullName?: string | null | undefined;
  avatarUrl?: string | null | undefined;
};

export type VerifyClerkUserExistsFn = (clerkUserId: string) => Promise<boolean>;

export const isClerkNotFoundError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const record = error as {
    status?: unknown;
    errors?: Array<{ code?: unknown }>;
  };

  if (record.status === 404) {
    return true;
  }

  if (
    Array.isArray(record.errors) &&
    record.errors.some((entry) => entry?.code === "resource_not_found")
  ) {
    return true;
  }

  return false;
};

export const normalizeClerkFullName = (
  firstName?: string | null,
  lastName?: string | null,
  fullName?: string | null
): string | null => {
  const explicit = fullName?.trim();
  if (explicit) {
    return explicit;
  }
  const combined = [firstName?.trim(), lastName?.trim()]
    .filter(Boolean)
    .join(" ")
    .trim();
  return combined || null;
};

export class IdentityService {
  public constructor(private readonly identityRepository: IdentityRepository) {}

  public async createProfile(input: CreateIdentityProfileInput) {
    const existingClerkUser =
      await this.identityRepository.findUserByClerkUserId(input.clerkUserId);
    const emailConflictUser = await this.identityRepository.findUserByEmail(
      input.email
    );
    const conflicts = await this.identityRepository.findConflicts({
      email: input.email,
      ...(existingClerkUser ? {} : { clerkUserId: input.clerkUserId }),
      username: input.username,
      ...(existingClerkUser?.userId
        ? { excludeUserId: existingClerkUser.userId }
        : {})
    });

    if (existingClerkUser) {
      if (existingClerkUser.hasProfile) {
        throw new AppError({
          code: "IDENTITY_ALREADY_EXISTS",
          messageKey: "errors.identity.user_or_profile_conflict",
          statusCode: 409,
          details: {
            email: false,
            clerkUserId: true,
            username: false
          }
        });
      }

      if (
        emailConflictUser &&
        emailConflictUser.userId !== existingClerkUser.userId
      ) {
        conflicts.email = true;
      }

      if (conflicts.email || conflicts.username) {
        throw new AppError({
          code: "IDENTITY_ALREADY_EXISTS",
          messageKey: "errors.identity.user_or_profile_conflict",
          statusCode: 409,
          details: conflicts
        });
      }

      try {
        return await this.identityRepository.createProfileForExistingUser(
          existingClerkUser.userId,
          input
        );
      } catch (error) {
        mapPrismaError(error);
      }
    }

    if (conflicts.email || conflicts.clerkUserId || conflicts.username) {
      throw new AppError({
        code: "IDENTITY_ALREADY_EXISTS",
        messageKey: "errors.identity.user_or_profile_conflict",
        statusCode: 409,
        details: conflicts
      });
    }

    try {
      return await this.identityRepository.createUserWithProfile(input);
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async listProfiles(input: IdentityProfileListQuery) {
    return this.identityRepository.listProfiles(input);
  }

  public async getProfileByUserId(userId: string) {
    const profile = await this.identityRepository.findProfileByUserId(userId);

    if (!profile) {
      throw new AppError({
        code: "IDENTITY_NOT_FOUND",
        messageKey: "errors.identity.profile_not_found",
        statusCode: 404,
        details: { userId }
      });
    }

    return profile;
  }

  public async updateProfile(
    userId: string,
    input: UpdateIdentityProfileInput
  ) {
    await this.getProfileByUserId(userId);

    const conflicts = await this.identityRepository.findConflicts({
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.username !== undefined ? { username: input.username } : {}),
      excludeUserId: userId
    });

    if (conflicts.email || conflicts.username) {
      throw new AppError({
        code: "IDENTITY_ALREADY_EXISTS",
        messageKey: "errors.identity.user_or_profile_conflict",
        statusCode: 409,
        details: conflicts
      });
    }

    try {
      return await this.identityRepository.updateProfile(userId, input);
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async deleteIdentity(userId: string) {
    const existingUser = await this.identityRepository.findUserById(userId);

    if (!existingUser) {
      throw new AppError({
        code: "IDENTITY_NOT_FOUND",
        messageKey: "errors.identity.profile_not_found",
        statusCode: 404,
        details: { userId }
      });
    }

    try {
      await this.identityRepository.deleteIdentity(userId);
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async syncUserFromClerk(input: ClerkSyncUserInput) {
    try {
      await this.identityRepository.upsertUserFromClerk(input);
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async getOrSyncUserByClerkId(
    clerkUserId: string,
    fetchClerkUser: () => Promise<string | ClerkUserSyncProfile | null>,
    verifyClerkUserExists?: VerifyClerkUserExistsFn
  ): Promise<{ userId: string; clerkUserId: string; role: "USER" | "PLATFORM_ADMIN" }> {
    const existingUser =
      await this.identityRepository.findUserByClerkUserId(clerkUserId);

    if (existingUser) {
      // Backfill Clerk display name / avatar once for accounts created prior to sync support
      if (existingUser.fullName === null && existingUser.avatarUrl === null) {
        try {
          const fetched = await fetchClerkUser();
          if (fetched && typeof fetched === "object") {
            const normalizedFull = normalizeClerkFullName(
              fetched.firstName,
              fetched.lastName,
              fetched.fullName
            );
            if (normalizedFull || fetched.avatarUrl) {
              await this.identityRepository.updateClerkProfileFields(existingUser.userId, {
                firstName: fetched.firstName ?? null,
                lastName: fetched.lastName ?? null,
                fullName: normalizedFull,
                avatarUrl: fetched.avatarUrl ?? null
              });
            }
          }
        } catch {
          // Best-effort backfill: never block request authentication
        }
      }

      return {
        userId: existingUser.userId,
        clerkUserId: existingUser.clerkUserId,
        role: existingUser.role ?? "USER"
      };
    }

    const fetched = await fetchClerkUser();
    const email = typeof fetched === "string" ? fetched : (fetched?.email ?? null);

    if (!email) {
      throw new AppError({
        code: "AUTHENTICATION_FAILED",
        messageKey: "errors.auth.user_resolution_failed",
        statusCode: 401
      });
    }

    // If a deleted Clerk account previously held this email (and webhook missed localhost), reclaim it safely
    const existingByEmail = await this.identityRepository.findUserByEmail(email);
    if (
      existingByEmail &&
      existingByEmail.clerkUserId !== clerkUserId &&
      verifyClerkUserExists
    ) {
      let stillExistsInClerk: boolean;
      try {
        stillExistsInClerk = await verifyClerkUserExists(
          existingByEmail.clerkUserId
        );
      } catch {
        stillExistsInClerk = true;
      }

      if (!stillExistsInClerk) {
        await this.identityRepository.deleteUserByClerkUserId(
          existingByEmail.clerkUserId
        );
      }
    }

    const syncInput: ClerkSyncUserInput =
      typeof fetched === "object" && fetched !== null
        ? {
            clerkUserId,
            email,
            firstName: fetched.firstName ?? null,
            lastName: fetched.lastName ?? null,
            fullName: normalizeClerkFullName(
              fetched.firstName,
              fetched.lastName,
              fetched.fullName
            ),
            avatarUrl: fetched.avatarUrl ?? null
          }
        : { clerkUserId, email };

    try {
      await this.identityRepository.upsertUserFromClerk(syncInput);
    } catch (error) {
      mapPrismaError(error);
    }

    const syncedUser =
      await this.identityRepository.findUserByClerkUserId(clerkUserId);

    if (!syncedUser) {
      throw new AppError({
        code: "AUTHENTICATION_FAILED",
        messageKey: "errors.auth.user_resolution_failed",
        statusCode: 401
      });
    }

    return {
      userId: syncedUser.userId,
      clerkUserId: syncedUser.clerkUserId,
      role: syncedUser.role ?? "USER"
    };
  }

  public async getCurrentUser(userId: string) {
    const user = await this.identityRepository.findUserById(userId);
    if (!user) {
      throw new AppError({
        code: "IDENTITY_NOT_FOUND",
        messageKey: "errors.identity.profile_not_found",
        statusCode: 404,
        details: { userId }
      });
    }

    return {
      userId: user.userId,
      clerkUserId: user.clerkUserId,
      email: user.email,
      role: user.role ?? "USER",
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      fullName: user.fullName ?? null,
      avatarUrl: user.avatarUrl ?? null
    };
  }

  public async syncCurrentUserProfile(
    userId: string,
    input?: SyncCurrentIdentityInput,
    fetchFromClerk?: (clerkUserId: string) => Promise<ClerkProfileFieldsUpdate | null>
  ) {
    const user = await this.identityRepository.findUserById(userId);
    if (!user) {
      throw new AppError({
        code: "IDENTITY_NOT_FOUND",
        messageKey: "errors.identity.profile_not_found",
        statusCode: 404,
        details: { userId }
      });
    }

    let clerkSnapshot: ClerkProfileFieldsUpdate | null = null;
    if (fetchFromClerk) {
      try {
        clerkSnapshot = await fetchFromClerk(user.clerkUserId);
      } catch {
        clerkSnapshot = null;
      }
    }

    const hasExplicitNameInInput =
      input?.firstName !== undefined ||
      input?.lastName !== undefined ||
      input?.fullName !== undefined;
    const shouldSyncNameFromClerk = user.fullName == null;

    const firstName = hasExplicitNameInInput
      ? input?.firstName
      : shouldSyncNameFromClerk
        ? clerkSnapshot?.firstName
        : undefined;
    const lastName = hasExplicitNameInInput
      ? input?.lastName
      : shouldSyncNameFromClerk
        ? clerkSnapshot?.lastName
        : undefined;
    const rawFullName = hasExplicitNameInInput
      ? input?.fullName
      : shouldSyncNameFromClerk
        ? clerkSnapshot?.fullName
        : undefined;
    const fullName =
      firstName !== undefined || lastName !== undefined || rawFullName !== undefined
        ? normalizeClerkFullName(firstName ?? null, lastName ?? null, rawFullName ?? null)
        : undefined;
    const avatarUrl =
      clerkSnapshot?.avatarUrl !== undefined
        ? clerkSnapshot.avatarUrl
        : input?.avatarUrl;

    await this.identityRepository.updateClerkProfileFields(userId, {
      ...(firstName !== undefined ? { firstName } : {}),
      ...(lastName !== undefined ? { lastName } : {}),
      ...(fullName !== undefined ? { fullName } : {}),
      ...(avatarUrl !== undefined ? { avatarUrl } : {})
    });

    return this.getCurrentUser(userId);
  }

  public async reconcileDeletedClerkUser(
    clerkUserId: string,
    verifyClerkUserExists?: VerifyClerkUserExistsFn
  ): Promise<{ deleted: boolean }> {
    const existingUser =
      await this.identityRepository.findUserByClerkUserId(clerkUserId);

    if (!existingUser || !verifyClerkUserExists) {
      return { deleted: false };
    }

    let stillExists: boolean;
    try {
      stillExists = await verifyClerkUserExists(clerkUserId);
    } catch {
      stillExists = true;
    }

    if (stillExists) {
      return { deleted: false };
    }

    await this.deleteUserSyncedFromClerk(clerkUserId);
    return { deleted: true };
  }

  public async deleteUserSyncedFromClerk(clerkUserId: string) {
    const existingUser =
      await this.identityRepository.findUserByClerkUserId(clerkUserId);

    if (!existingUser) {
      return;
    }

    try {
      await this.identityRepository.deleteUserByClerkUserId(clerkUserId);
    } catch (error) {
      mapPrismaError(error);
    }
  }
}
