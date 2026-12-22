import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { TournamentUmpiresRepository } from "./tournament-umpires.repository.js";

describe("umpire assignments", () => {
  it("filters by the signed-in umpire and selected tournament before pagination", async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const repository = new TournamentUmpiresRepository({
      tournamentMatch: { findMany }
    } as unknown as PrismaClient);

    await repository.listAssigned("umpire-1", 50, "tournament-2");

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        umpireUserId: "umpire-1",
        status: { in: ["PENDING", "IN_PROGRESS"] },
        tournamentCategoryEntry: { tournamentId: "tournament-2" }
      },
      skip: 50,
      take: 51
    }));
  });
});
