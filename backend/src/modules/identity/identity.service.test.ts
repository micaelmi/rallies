import { describe, expect, it, vi } from "vitest";
import { IdentityService } from "./identity.service.js";
import type { IdentityRepository, IdentityUserRecord } from "./identity.types.js";

const makeUserRecord = (
  overrides: Partial<IdentityUserRecord> = {}
): IdentityUserRecord => ({
  userId: "user_1",
  clerkUserId: "clerk_1",
  email: "player@example.com",
  firstName: "Micael",
  lastName: "Silva",
  fullName: "DB Custom Name",
  avatarUrl: "https://example.com/old-avatar.png",
  role: "USER",
  hasProfile: true,
  ...overrides
});

const createMockIdentityRepository = (): {
  [K in keyof IdentityRepository]: ReturnType<typeof vi.fn<IdentityRepository[K]>>;
} => ({
  findUserById: vi.fn(),
  findUserByClerkUserId: vi.fn(),
  findUserByEmail: vi.fn(),
  findProfileByUserId: vi.fn(),
  listProfiles: vi.fn(),
  findConflicts: vi.fn(),
  createUserWithProfile: vi.fn(),
  createProfileForExistingUser: vi.fn(),
  updateProfile: vi.fn(),
  deleteIdentity: vi.fn(),
  upsertUserFromClerk: vi.fn(),
  updateClerkProfileFields: vi.fn(),
  deleteUserByClerkUserId: vi.fn()
});

describe("IdentityService", () => {
  it("deletes local user in reconcileDeletedClerkUser only when Clerk confirms account is gone", async () => {
    const repo = createMockIdentityRepository();
    repo.findUserByClerkUserId.mockResolvedValue(makeUserRecord());
    const service = new IdentityService(repo);

    const kept = await service.reconcileDeletedClerkUser(
      "clerk_1",
      async () => true
    );
    expect(kept).toEqual({ deleted: false });
    expect(repo.deleteUserByClerkUserId).not.toHaveBeenCalled();

    const deleted = await service.reconcileDeletedClerkUser(
      "clerk_1",
      async () => false
    );
    expect(deleted).toEqual({ deleted: true });
    expect(repo.deleteUserByClerkUserId).toHaveBeenCalledWith("clerk_1");
  });

  it("does not overwrite existing database fullName on avatar-only syncCurrentUserProfile", async () => {
    const repo = createMockIdentityRepository();
    repo.findUserById.mockResolvedValue(
      makeUserRecord({ fullName: "Database Player Name" })
    );

    const service = new IdentityService(repo);
    await service.syncCurrentUserProfile(
      "user_1",
      { avatarUrl: "https://example.com/new-avatar.png" },
      async () => ({
        firstName: "Clerk",
        lastName: "Name",
        fullName: "Clerk Name",
        avatarUrl: "https://example.com/new-avatar.png"
      })
    );

    expect(repo.updateClerkProfileFields).toHaveBeenCalledWith("user_1", {
      avatarUrl: "https://example.com/new-avatar.png"
    });
  });
});
