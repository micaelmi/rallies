import { describe, expect, it, vi } from "vitest";
import type { WalletService } from "../wallet/wallet.service.js";
import { InMemoryRoomManager } from "./room.manager.js";
import { createScoreboardSessionSchema } from "./scoreboard.schemas.js";
import {
  ScoreboardService,
  computeCurrentServer
} from "./scoreboard.service.js";
import {
  BROADCAST_UPGRADE_COST,
  UnauthorizedScoreboardActionError,
  type ScoreboardRepository
} from "./scoreboard.types.js";

const createMockScoreboardRepo = (): {
  [K in keyof ScoreboardRepository]: ReturnType<
    typeof vi.fn<ScoreboardRepository[K]>
  >;
} => ({
  saveMatchHistory: vi.fn(),
  updateScoreboardSessionStatus: vi.fn(),
  getMatchHistoryByUserId: vi.fn(),
  findFinishedMatchBySessionId: vi.fn(async () => null),
  archiveMatchForUser: vi.fn(),
  canManageTournamentMatch: vi.fn(async () => false)
});

const createMockWalletService = () =>
  ({
    consumeCredits: vi.fn()
  }) as unknown as WalletService & {
    consumeCredits: ReturnType<typeof vi.fn>;
  };

describe("ScoreboardService & ITTF Table Tennis Rules", () => {
  it("preserves live points across an umpire handoff and denies the old connection", async () => {
    let activeUmpire = "umpire-a";
    const service = new ScoreboardService(
      new InMemoryRoomManager(), createMockScoreboardRepo(), createMockWalletService(),
      {
        canControlLiveMatch: async (_match, user) => user === activeUmpire,
        withLiveControl: async (_match, user, sessionId, run) => {
          if (user !== activeUmpire) throw new UnauthorizedScoreboardActionError({ sessionId });
          return run();
        },
        submitLive: vi.fn(),
        findReceipt: async () => null
      }
    );
    const room = await service.createSession("umpire-a", {
      matchFormat: "SINGLES", playerAIds: ["player-a"], playerBIds: ["player-b"],
      bestOf: 5, isPrivate: true
    }, "tournament-match");
    await service.handlePointScored(room.sessionId, "A", 1, activeUmpire);
    activeUmpire = "umpire-b";

    await expect(service.getSession(room.sessionId, "umpire-a")).rejects.toBeInstanceOf(UnauthorizedScoreboardActionError);
    await expect(service.getSession(room.sessionId, "player-a")).rejects.toBeInstanceOf(UnauthorizedScoreboardActionError);
    await expect(service.handlePointScored(room.sessionId, "A", 1, "umpire-a")).rejects.toBeInstanceOf(UnauthorizedScoreboardActionError);
    expect((await service.getSession(room.sessionId, activeUmpire)).pointsA).toBe(1);
    expect((await service.handlePointScored(room.sessionId, "A", 1, activeUmpire)).room.pointsA).toBe(2);
  });

  it("returns the same delegated confirmation receipt after the room is gone", async () => {
    const repo = createMockScoreboardRepo();
    let receipt: Awaited<ReturnType<import("./scoreboard.service.js").DelegatedScoreboardAccess["findReceipt"]>> = null;
    const submitLive = vi.fn<import("./scoreboard.service.js").DelegatedScoreboardAccess["submitLive"]>(
      async (_match, _actor, history) => {
        receipt = {
          matchId: "history", sessionId: history.sessionId, saved: true,
          finalScoreA: 1, finalScoreB: 0, games: history.setsData
        };
      }
    );
    const service = new ScoreboardService(new InMemoryRoomManager(), repo, createMockWalletService(), {
      canControlLiveMatch: async () => true,
      withLiveControl: async (_match, _actor, _session, run) => run(),
      submitLive, findReceipt: async () => receipt
    });
    const room = await service.createSession("umpire", {
      matchFormat: "SINGLES", playerAIds: ["a"], playerBIds: ["b"], bestOf: 1, isPrivate: true
    }, "tournament-match");
    for (let point = 0; point < 11; point++) {
      await service.handlePointScored(room.sessionId, "A", 1, "umpire");
    }
    const first = await service.finishAndSave(room.sessionId, "umpire");
    expect(first).toMatchObject({ saved: true, finalScoreA: 1, finalScoreB: 0 });
    expect(await service.finishAndSave(room.sessionId, "umpire")).toEqual(first);
    expect(submitLive).toHaveBeenCalledTimes(1);
    expect(repo.saveMatchHistory).not.toHaveBeenCalled();
  });
  it("validates SINGLES (2 total) and DOUBLES (4 total) player counts via Zod schema", () => {
    const validSingles = createScoreboardSessionSchema.safeParse({
      matchFormat: "SINGLES",
      playerAIds: ["u1"],
      playerBIds: ["u2"]
    });
    expect(validSingles.success).toBe(true);

    const invalidSingles = createScoreboardSessionSchema.safeParse({
      matchFormat: "SINGLES",
      playerAIds: ["u1", "u3"],
      playerBIds: ["u2"]
    });
    expect(invalidSingles.success).toBe(false);

    const validDoubles = createScoreboardSessionSchema.safeParse({
      matchFormat: "DOUBLES",
      playerAIds: ["u1", "u2"],
      playerBIds: ["u3", "u4"]
    });
    expect(validDoubles.success).toBe(true);
  });

  it("triggers set victory at 11-9, continues at 11-10, and resolves deuce at 12-10", async () => {
    const roomManager = new InMemoryRoomManager();
    const repo = createMockScoreboardRepo();
    const wallet = createMockWalletService();
    const service = new ScoreboardService(roomManager, repo, wallet);

    // Scenario A: 11-9 wins Set 1 immediately
    const s1 = await service.createSession("owner_1", {
      matchFormat: "SINGLES",
      playerAIds: ["owner_1"],
      playerBIds: ["player_2"],
      bestOf: 5,
      isPrivate: true
    });

    for (let i = 0; i < 9; i++) {
      await service.handlePointScored(s1.sessionId, "A", 1, "owner_1");
      await service.handlePointScored(s1.sessionId, "B", 1, "owner_1");
    }
    await service.handlePointScored(s1.sessionId, "A", 1, "owner_1");
    const win11_9 = await service.handlePointScored(
      s1.sessionId,
      "A",
      1,
      "owner_1"
    );

    expect(win11_9.setFinished).toBe(true);
    expect(win11_9.completedSet).toEqual({
      gameNumber: 1,
      team1Points: 11,
      team2Points: 9
    });
    expect(win11_9.room.setsWonA).toBe(1);
    expect(win11_9.room.currentGameNumber).toBe(2);
    expect(win11_9.room.pointsA).toBe(0);
    expect(win11_9.room.pointsB).toBe(0);

    // Scenario B: 11-10 does not win; 12-10 wins Set 1
    const s2 = await service.createSession("owner_1", {
      matchFormat: "SINGLES",
      playerAIds: ["owner_1"],
      playerBIds: ["player_2"],
      bestOf: 5,
      isPrivate: true
    });

    for (let i = 0; i < 10; i++) {
      await service.handlePointScored(s2.sessionId, "A", 1, "owner_1");
      await service.handlePointScored(s2.sessionId, "B", 1, "owner_1");
    }

    const at11_10 = await service.handlePointScored(
      s2.sessionId,
      "A",
      1,
      "owner_1"
    );
    expect(at11_10.setFinished).toBe(false);
    expect(at11_10.room.pointsA).toBe(11);
    expect(at11_10.room.pointsB).toBe(10);
    expect(at11_10.room.gamePointSide).toBe("A");

    const at12_10 = await service.handlePointScored(
      s2.sessionId,
      "A",
      1,
      "owner_1"
    );
    expect(at12_10.setFinished).toBe(true);
    expect(at12_10.completedSet).toEqual({
      gameNumber: 1,
      team1Points: 12,
      team2Points: 10
    });
    // Zero DB calls during active point scoring
    expect(repo.saveMatchHistory).not.toHaveBeenCalled();
  });

  it("rotates serve every 2 points until 10-10, then every 1 point in deuce, and flips initial server next set", async () => {
    expect(computeCurrentServer(0, 0, "A")).toBe("A");
    expect(computeCurrentServer(1, 0, "A")).toBe("A");
    expect(computeCurrentServer(1, 1, "A")).toBe("B");
    expect(computeCurrentServer(2, 1, "A")).toBe("B");
    expect(computeCurrentServer(2, 2, "A")).toBe("A");
    // Deuce alternation every 1 point past 10-10
    expect(computeCurrentServer(10, 10, "A")).toBe("A");
    expect(computeCurrentServer(11, 10, "A")).toBe("B");
    expect(computeCurrentServer(11, 11, "A")).toBe("A");
    expect(computeCurrentServer(12, 11, "A")).toBe("B");

    const roomManager = new InMemoryRoomManager();
    const repo = createMockScoreboardRepo();
    const wallet = createMockWalletService();
    const service = new ScoreboardService(roomManager, repo, wallet);

    const room = await service.createSession("owner_1", {
      matchFormat: "SINGLES",
      playerAIds: ["owner_1"],
      playerBIds: ["player_2"],
      bestOf: 5,
      isPrivate: true
    });
    expect(room.initialServerSide).toBe("A");

    for (let i = 0; i < 11; i++) {
      await service.handlePointScored(room.sessionId, "A", 1, "owner_1");
    }
    const set2Room = await roomManager.getRoomState(room.sessionId);
    expect(set2Room?.initialServerSide).toBe("B");
    expect(set2Room?.currentServerSide).toBe("B");
  });

  it("blocks unauthorized users from scoring points and unlocks broadcast with credit deduction", async () => {
    const roomManager = new InMemoryRoomManager();
    const repo = createMockScoreboardRepo();
    const wallet = createMockWalletService();
    wallet.consumeCredits.mockResolvedValue({
      wallet: { balance: 80 },
      alreadyProcessed: false
    });
    const service = new ScoreboardService(roomManager, repo, wallet);

    const room = await service.createSession("owner_1", {
      matchFormat: "SINGLES",
      playerAIds: ["owner_1"],
      playerBIds: ["player_2"],
      bestOf: 5,
      isPrivate: true
    });

    await expect(
      service.handlePointScored(room.sessionId, "A", 1, "intruder_9")
    ).rejects.toBeInstanceOf(UnauthorizedScoreboardActionError);

    const unlocked = await service.unlockExtendedBroadcast(
      room.sessionId,
      "owner_1",
      "550e8400-e29b-41d4-a716-446655440901"
    );

    expect(unlocked.isPrivate).toBe(false);
    expect(unlocked.broadcastUnlocked).toBe(true);
    expect(wallet.consumeCredits).toHaveBeenCalledWith(
      "owner_1",
      BROADCAST_UPGRADE_COST,
      "BROADCAST_UNLOCK",
      "550e8400-e29b-41d4-a716-446655440901",
      expect.stringContaining(room.sessionId)
    );
  });

  it("persists durable Match on finishAndSave and deletes ephemeral room", async () => {
    const roomManager = new InMemoryRoomManager();
    const repo = createMockScoreboardRepo();
    repo.saveMatchHistory.mockResolvedValue({
      matchId: "match_1",
      sessionId: "sess_1",
      finalScoreA: 1,
      finalScoreB: 0
    });
    const wallet = createMockWalletService();
    const service = new ScoreboardService(roomManager, repo, wallet);

    const room = await service.createSession("owner_1", {
      matchFormat: "SINGLES",
      playerAIds: ["owner_1"],
      playerBIds: ["player_2"],
      bestOf: 3,
      isPrivate: true
    });

    for (let i = 0; i < 11; i++) {
      await service.handlePointScored(room.sessionId, "A", 1, "owner_1");
    }

    const finished = await service.finishAndSave(room.sessionId, "owner_1");
    expect(finished.matchId).toBe("match_1");
    expect(repo.saveMatchHistory).toHaveBeenCalledTimes(1);
    await expect(roomManager.getRoomState(room.sessionId)).resolves.toBeNull();
  });

  it("auto-swaps sides each set and supports manual switchSides and switchServer", async () => {
    const roomManager = new InMemoryRoomManager();
    const repo = createMockScoreboardRepo();
    const wallet = createMockWalletService();
    const service = new ScoreboardService(roomManager, repo, wallet);

    const room = await service.createSession("owner_1", {
      matchFormat: "SINGLES",
      playerAIds: ["owner_1"],
      playerBIds: ["player_2"],
      bestOf: 5,
      isPrivate: true
    });
    expect(room.sidesSwapped).toBe(false);
    expect(room.initialServerSide).toBe("A");
    expect(room.currentServerSide).toBe("A");

    // Manual switchSides & switchServer before playing
    const swappedManual = await service.switchSides(room.sessionId, "owner_1");
    expect(swappedManual.sidesSwapped).toBe(true);

    const switchedServe = await service.switchServer(room.sessionId, "owner_1");
    expect(switchedServe.initialServerSide).toBe("B");
    expect(switchedServe.currentServerSide).toBe("B");

    // Unauthorized actor gets 403
    await expect(
      service.switchSides(room.sessionId, "intruder_9")
    ).rejects.toBeInstanceOf(UnauthorizedScoreboardActionError);
    await expect(
      service.switchServer(room.sessionId, "intruder_9")
    ).rejects.toBeInstanceOf(UnauthorizedScoreboardActionError);

    // Score 4-3 mid-set: total=7 -> block 3 -> opposite of initialServerSide ("B") = "A"
    for (let i = 0; i < 4; i++) {
      await service.handlePointScored(room.sessionId, "A", 1, "owner_1");
    }
    for (let i = 0; i < 3; i++) {
      await service.handlePointScored(room.sessionId, "B", 1, "owner_1");
    }
    const midSet = await roomManager.getRoomState(room.sessionId);
    expect(midSet?.currentServerSide).toBe("A");

    const switchedMidSet = await service.switchServer(room.sessionId, "owner_1");
    expect(switchedMidSet.initialServerSide).toBe("A");
    expect(switchedMidSet.currentServerSide).toBe("B");

    // Finish Set 1 (A goes 4 -> 11, B at 3): Set 2 flips sidesSwapped (true -> false) and initialServerSide (A -> B)
    for (let i = 0; i < 7; i++) {
      await service.handlePointScored(room.sessionId, "A", 1, "owner_1");
    }
    const set2Room = await roomManager.getRoomState(room.sessionId);
    expect(set2Room?.currentGameNumber).toBe(2);
    expect(set2Room?.sidesSwapped).toBe(false);
    expect(set2Room?.initialServerSide).toBe("B");
    expect(set2Room?.currentServerSide).toBe("B");
  });

  it("does not save a match finished with 0-0 sets and still deletes the ephemeral room", async () => {
    const roomManager = new InMemoryRoomManager();
    const repo = createMockScoreboardRepo();
    const wallet = createMockWalletService();
    const service = new ScoreboardService(roomManager, repo, wallet);

    const room = await service.createSession("owner_1", {
      matchFormat: "SINGLES",
      playerAIds: ["owner_1"],
      playerBIds: ["player_2"],
      bestOf: 5,
      isPrivate: true
    });

    await service.handlePointScored(room.sessionId, "A", 1, "owner_1");
    await service.handlePointScored(room.sessionId, "B", 1, "owner_1");

    const finished = await service.finishAndSave(room.sessionId, "owner_1");
    expect(finished).toEqual({
      matchId: null,
      sessionId: room.sessionId,
      saved: false,
      finalScoreA: 0,
      finalScoreB: 0,
      games: []
    });
    expect(repo.saveMatchHistory).not.toHaveBeenCalled();
    await expect(roomManager.getRoomState(room.sessionId)).resolves.toBeNull();
  });

  it("archives matches for owner/participant and rejects unrelated actors", async () => {
    const roomManager = new InMemoryRoomManager();
    const repo = createMockScoreboardRepo();
    const wallet = createMockWalletService();
    const service = new ScoreboardService(roomManager, repo, wallet);

    repo.archiveMatchForUser.mockResolvedValueOnce("ARCHIVED");
    await expect(service.archiveMatch("match_1", "owner_1")).resolves.toEqual({
      matchId: "match_1",
      archived: true
    });

    repo.archiveMatchForUser.mockResolvedValueOnce("FORBIDDEN");
    await expect(
      service.archiveMatch("match_1", "intruder_9")
    ).rejects.toBeInstanceOf(UnauthorizedScoreboardActionError);
  });

  it("charges 20 coins when creating a non-private session without tournamentMatchId, and exempts authorized tournament matches", async () => {
    const roomManager = new InMemoryRoomManager();
    const repo = createMockScoreboardRepo();
    const wallet = createMockWalletService();
    wallet.consumeCredits.mockResolvedValue({
      wallet: { balance: 80 },
      alreadyProcessed: false
    });
    const service = new ScoreboardService(roomManager, repo, wallet);

    const publicRoom = await service.createSession("user_1", {
      matchFormat: "SINGLES",
      playerAIds: ["user_1"],
      playerBIds: ["user_2"],
      bestOf: 5,
      isPrivate: false,
      idempotencyKey: "11111111-1111-4111-8111-111111111111"
    });
    expect(publicRoom.broadcastUnlocked).toBe(true);
    expect(wallet.consumeCredits).toHaveBeenCalledWith(
      "user_1",
      BROADCAST_UPGRADE_COST,
      "BROADCAST_UNLOCK",
      "11111111-1111-4111-8111-111111111111",
      expect.any(String)
    );

    wallet.consumeCredits.mockClear();
    repo.canManageTournamentMatch.mockResolvedValueOnce(true);
    const tourRoom = await service.createSession("user_1", {
      matchFormat: "SINGLES",
      playerAIds: ["user_1"],
      playerBIds: ["user_2"],
      bestOf: 5,
      isPrivate: false,
      tournamentMatchId: "tm_1"
    });
    expect(tourRoom.broadcastUnlocked).toBe(true);
    expect(wallet.consumeCredits).not.toHaveBeenCalled();

    repo.canManageTournamentMatch.mockResolvedValueOnce(false);
    await expect(
      service.createSession("user_2", {
        matchFormat: "SINGLES",
        playerAIds: ["user_1"],
        playerBIds: ["user_2"],
        bestOf: 5,
        isPrivate: false,
        tournamentMatchId: "tm_1"
      })
    ).rejects.toThrow(UnauthorizedScoreboardActionError);
  });
});
