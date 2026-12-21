import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { ClubMessagesService } from "./clubs.messages.service.js";
import {
  createMessageBody,
  listMessagesQuery
} from "./clubs.messages.schemas.js";
import type { ClubMemberRole } from "./clubs.types.js";

const viewer = { userId: "member" };
const input = { body: "hello", clientMessageId: randomUUID() };
function setup(role: ClubMemberRole | null) {
  const repo = {
    access: async () => ({ role }),
    list: vi.fn(),
    find: vi.fn(),
    createOnce: vi.fn(),
    authorOf: async () => "other",
    softDelete: vi.fn()
  };
  const limiter = { retryAfterSeconds: vi.fn() };
  return { repo, limiter, service: new ClubMessagesService(repo, limiter) };
}

describe("club messages", () => {
  it("rejects malformed, oversized and unknown input", () => {
    for (const body of ["  ", "a".repeat(1001), "a\0"]) {
      expect(createMessageBody.safeParse({ ...input, body }).success).toBe(
        false
      );
    }
    expect(
      createMessageBody.safeParse({ ...input, authorId: "fake" }).success
    ).toBe(false);
    for (const query of [
      { limit: 51 },
      { limit: 0 },
      { cursor: "bad" },
      { offset: 3 }
    ]) {
      expect(listMessagesQuery.safeParse(query).success).toBe(false);
    }
  });

  it("checks membership before reads and writes", async () => {
    const { service, repo, limiter } = setup(null);
    await expect(
      service.list("club", viewer, { limit: 30 })
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.send("club", viewer, input)).rejects.toMatchObject({
      statusCode: 403
    });
    expect(repo.list).not.toHaveBeenCalled();
    expect(limiter.retryAfterSeconds).not.toHaveBeenCalled();
  });

  it.each(["OWNER", "ADMIN"] as const)("allows %s moderation", async (role) => {
    const { service, repo } = setup(role);
    await service.remove("club", "message", viewer);
    expect(repo.softDelete).toHaveBeenCalledWith("club", "message");
  });

  it("fails closed on limiter failure or exhausted quota", async () => {
    const { service, limiter, repo } = setup("MEMBER");
    limiter.retryAfterSeconds
      .mockRejectedValueOnce(new Error())
      .mockResolvedValueOnce(9);
    await expect(service.send("club", viewer, input)).rejects.toMatchObject({
      statusCode: 503
    });
    await expect(service.send("club", viewer, input)).rejects.toMatchObject({
      statusCode: 429,
      details: { retryAfter: 9 }
    });
    expect(repo.createOnce).not.toHaveBeenCalled();
  });
});
