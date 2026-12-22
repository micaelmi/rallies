import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { TournamentManagersRepository } from "./tournament-managers.repository.js";
import { TournamentManagersService } from "./tournament-managers.service.js";

describe("tournament manager appointments", () => {
  it("lets the owner independently grant and remove two managers", async () => {
    const users = new Set<string>();
    const prisma = {
      tournament: { findUnique: async () => ({ createdById: "owner", league: null }) },
      profile: { findUnique: async ({ where }: { where: { username: string } }) => ({ userId: where.username }) },
      tournamentManager: {
        createMany: async ({ data }: { data: { userId: string } }) => {
          const count = users.has(data.userId) ? 0 : 1;
          users.add(data.userId);
          return { count };
        },
        deleteMany: async ({ where }: { where: { userId: string } }) => ({
          count: users.delete(where.userId) ? 1 : 0
        }),
        findMany: async () => [...users].map((userId) => ({
          userId, user: { fullName: userId, profile: { username: userId } }
        }))
      },
      adminAuditLog: { create: vi.fn() },
      $transaction: <T>(run: (tx: unknown) => T): T => run(prisma)
    };
    const service = new TournamentManagersService(new TournamentManagersRepository(prisma as unknown as PrismaClient));
    const owner = { userId: "owner" };
    await service.grant("tournament", owner, "manager-one");
    expect(await service.grant("tournament", owner, "manager-two")).toHaveLength(2);
    await expect(service.revoke("tournament", { userId: "manager-two" }, "manager-one"))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(await service.revoke("tournament", owner, "manager-one"))
      .toMatchObject([{ userId: "manager-two" }]);
    expect(prisma.adminAuditLog.create).toHaveBeenCalledTimes(3);
  });

  it("uses the league owner for stage appointments instead of the stage creator", async () => {
    const repository = new TournamentManagersRepository({
      tournament: { findUnique: async () => ({ createdById: "former-admin", league: { ownerId: "owner" } }) },
      tournamentManager: { findMany: async () => [] }
    } as unknown as PrismaClient);
    const service = new TournamentManagersService(repository);
    await expect(service.list("stage", { userId: "former-admin" })).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.list("stage", { userId: "owner" })).resolves.toEqual([]);
  });
});
