import type { PrismaClient } from "@prisma/client";
import websocket from "@fastify/websocket";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider
} from "fastify-type-provider-zod";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import type { AppEnv } from "../../config/env.js";
import { authPlugin } from "../../plugins/auth.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { localeContextPlugin } from "../../plugins/locale-context.js";
import { InMemoryRoomManager } from "./room.manager.js";
import { registerScoreboardRoutes } from "./scoreboard.routes.js";

const testEnv: AppEnv = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 3344,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rallies",
  CLERK_SECRET_KEY: "sk_test_mock"
};

const createInMemoryScoreboardPrisma = () => {
  const users = new Map([
    ["user_1", { id: "user_1", clerkUserId: "clerk_1", email: "hugo@example.com" }],
    ["user_2", { id: "user_2", clerkUserId: "clerk_2", email: "bruna@example.com" }],
    ["user_3", { id: "user_3", clerkUserId: "clerk_3", email: "intruder@example.com" }]
  ]);

  const matches: Array<{
    id: string;
    createdById: string;
    format: "SINGLES" | "DOUBLES";
    bestOf: number;
    status: string;
    createdAt: Date;
    participants: Array<{
      id: string;
      team: number;
      position: number | null;
      participantType: "USER" | "GUEST";
      userId: string | null;
      displayName: string;
    }>;
    games: Array<{
      gameNumber: number;
      team1Points: number;
      team2Points: number;
    }>;
  }> = [];

  let matchCreateCalls = 0;

  const client = {
    user: {
      findUnique: async ({
        where
      }: {
        where: { id?: string; clerkUserId?: string };
      }) => {
        for (const u of users.values()) {
          if (
            (where.id && u.id === where.id) ||
            (where.clerkUserId && u.clerkUserId === where.clerkUserId)
          ) {
            return { ...u, profile: null };
          }
        }
        return null;
      },
      findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.filter((id) => users.has(id)).map((id) => ({ id }))
    },
    match: {
      create: async ({
        data
      }: {
        data: {
          createdById: string;
          format: "SINGLES" | "DOUBLES";
          bestOf: number;
          status: string;
          participants: {
            create: Array<{
              team: number;
              position: number | null;
              participantType: "USER" | "GUEST";
              userId: string | null;
              displayName: string;
            }>;
          };
          games: {
            create: Array<{
              gameNumber: number;
              team1Points: number;
              team2Points: number;
            }>;
          };
        };
      }) => {
        matchCreateCalls += 1;
        const id = `match_${matches.length + 1}`;
        const created = {
          id,
          createdById: data.createdById,
          format: data.format,
          bestOf: data.bestOf,
          status: data.status,
          createdAt: new Date(),
          participants: data.participants.create.map((p, idx) => ({
            id: `mp_${idx + 1}`,
            ...p
          })),
          games: data.games.create
        };
        matches.push(created);
        return { id };
      },
      findMany: async () => matches,
      count: async () => matches.length
    },
    wallet: {
      upsert: vi.fn(async ({ where }: { where: { userId: string } }) => ({
        id: `wallet_${where.userId}`,
        userId: where.userId,
        currentBalance: 100
      })),
      findUnique: vi.fn(async ({ where }: { where: { userId?: string; id?: string } }) => ({
        id: where.id ?? `wallet_${where.userId ?? "user_1"}`,
        userId: where.userId ?? "user_1",
        currentBalance: 100
      })),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: { currentBalance: number } }) => ({
        id: where.id,
        userId: where.id.replace(/^wallet_/, ""),
        currentBalance: data.currentBalance
      }))
    },
    ledgerEntry: {
      findFirst: vi.fn(async () => null),
      groupBy: vi.fn(async () => [{ type: "CREDIT", _sum: { amount: 100 } }]),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: "ledger_1",
        createdAt: new Date(),
        ...data
      }))
    },
    $queryRaw: vi.fn(async () => [{ id: "locked" }])
  };

  const prisma = {
    ...client,
    $transaction: async <T>(fn: (tx: typeof client) => Promise<T>): Promise<T> =>
      fn(client)
  };

  return {
    prisma: prisma as unknown as PrismaClient,
    getMatchCreateCalls: () => matchCreateCalls,
    getMatches: () => matches
  };
};

const connectWs = (url: string, headers?: Record<string, string>) =>
  new Promise<{
    ws: WebSocket;
    messages: Array<Record<string, unknown>>;
    waitForMessage: (predicate: (msg: Record<string, unknown>) => boolean) => Promise<Record<string, unknown>>;
    waitForClose: () => Promise<{ code: number; reason: string }>;
  }>((resolve) => {
    const ws = new WebSocket(url, { headers });
    const messages: Array<Record<string, unknown>> = [];
    const listeners: Array<(msg: Record<string, unknown>) => void> = [];

    ws.on("message", (raw) => {
      const parsed = JSON.parse(raw.toString("utf8")) as Record<string, unknown>;
      messages.push(parsed);
      for (const listener of listeners) {
        listener(parsed);
      }
    });

    const waitForMessage = (predicate: (msg: Record<string, unknown>) => boolean) =>
      new Promise<Record<string, unknown>>((res, rej) => {
        const existing = messages.find(predicate);
        if (existing) {
          res(existing);
          return;
        }
        const timer = setTimeout(
          () => rej(new Error("Timed out waiting for WebSocket message")),
          5000
        );
        listeners.push((msg) => {
          if (predicate(msg)) {
            clearTimeout(timer);
            res(msg);
          }
        });
      });

    const waitForClose = () =>
      new Promise<{ code: number; reason: string }>((res) => {
        ws.once("close", (code, reason) => {
          res({ code, reason: reason.toString("utf8") });
        });
      });

    resolve({ ws, messages, waitForMessage, waitForClose });
  });

describe("Scoreboard WebSocket & Save-to-History integration", () => {
  let app: ReturnType<typeof Fastify>;
  let db: ReturnType<typeof createInMemoryScoreboardPrisma>;
  let roomManager: InMemoryRoomManager;
  let wsBaseUrl: string;

  beforeEach(async () => {
    db = createInMemoryScoreboardPrisma();
    roomManager = new InMemoryRoomManager();

    app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.decorate("config", testEnv);
    app.decorate("prisma", db.prisma);

    await app.register(websocket);
    await app.register(authPlugin, {
      verifyAuthToken: async (token: string) => {
        if (token === "token_user_1") return { sub: "clerk_1" };
        if (token === "token_user_2") return { sub: "clerk_2" };
        if (token === "token_user_3") return { sub: "clerk_3" };
        throw new Error("Invalid token");
      },
      fetchClerkUserEmail: async () => null
    });
    await app.register(localeContextPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(registerScoreboardRoutes, {
      prefix: "/api/v1/scoreboard",
      roomManager
    });

    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    wsBaseUrl = address.replace(/^http/, "ws");
  });

  afterEach(async () => {
    await app.close();
  });

  it("rejects unauthorized WebSocket connections to private rooms with close code 4003", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/scoreboard/sessions",
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        matchFormat: "SINGLES",
        playerAIds: ["user_1"],
        playerBIds: ["user_2"],
        isPrivate: true
      }
    });
    expect(createRes.statusCode).toBe(201);
    const { sessionId } = createRes.json();

    // Unauthenticated subscriber
    const anonClient = await connectWs(
      `${wsBaseUrl}/api/v1/scoreboard/live/${sessionId}`
    );
    const anonClose = await anonClient.waitForClose();
    expect(anonClose.code).toBe(4003);

    // Authenticated non-participant
    const intruderClient = await connectWs(
      `${wsBaseUrl}/api/v1/scoreboard/live/${sessionId}?token=token_user_3`
    );
    const intruderClose = await intruderClient.waitForClose();
    expect(intruderClose.code).toBe(4003);
  });

  it("streams WebSocket point updates without writing to Postgres, then saves Match and clears room on finish", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/scoreboard/sessions",
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        matchFormat: "SINGLES",
        playerAIds: ["user_1"],
        playerBIds: ["user_2"],
        playerANames: ["Hugo"],
        playerBNames: ["Bruna"],
        bestOf: 3,
        isPrivate: false
      }
    });
    expect(createRes.statusCode).toBe(201);
    const { sessionId } = createRes.json();

    const ownerConn = await connectWs(
      `${wsBaseUrl}/api/v1/scoreboard/live/${sessionId}?token=token_user_1`
    );
    const spectatorConn = await connectWs(
      `${wsBaseUrl}/api/v1/scoreboard/live/${sessionId}`
    );

    await ownerConn.waitForMessage((m) => m.type === "room_state");
    await spectatorConn.waitForMessage((m) => m.type === "room_state");

    for (let point = 1; point <= 10; point += 1) {
      ownerConn.ws.send(
        JSON.stringify({ scoringSide: "A", pointsDelta: 1 })
      );
      const update = await spectatorConn.waitForMessage(
        (m) =>
          m.type === "point_scored" &&
          (m.room as { pointsA: number }).pointsA === point
      );
      if (point === 1) {
        expect((update.room as { pointsA: number }).pointsA).toBe(1);
      }
    }

    ownerConn.ws.send(
      JSON.stringify({ scoringSide: "A", pointsDelta: 1 })
    );
    const setFinishedMsg = await spectatorConn.waitForMessage(
      (m) => m.type === "set_finished"
    );
    expect((setFinishedMsg.room as { setsWonA: number }).setsWonA).toBe(1);
    expect(db.getMatchCreateCalls()).toBe(0);

    // Finish via REST and verify durable Postgres write + ephemeral room deletion
    const finishRes = await app.inject({
      method: "POST",
      url: `/api/v1/scoreboard/sessions/${sessionId}/finish`,
      headers: { authorization: "Bearer token_user_1" },
      payload: {}
    });

    expect(finishRes.statusCode).toBe(200);
    expect(finishRes.json().matchId).toBe("match_1");
    expect(finishRes.json().saved).toBe(true);
    expect(db.getMatchCreateCalls()).toBe(1);
    await expect(roomManager.getRoomState(sessionId)).resolves.toBeNull();

    const historyRes = await app.inject({
      method: "GET",
      url: "/api/v1/scoreboard/history",
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.json().items).toHaveLength(1);
    expect(historyRes.json().items[0].games[0]).toMatchObject({
      gameNumber: 1,
      team1Points: 11,
      team2Points: 0
    });

    ownerConn.ws.close();
    spectatorConn.ws.close();
  });

  it("switches sides and server via REST, blocks unauthorized actors, and broadcasts room_state", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/scoreboard/sessions",
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        matchFormat: "SINGLES",
        playerAIds: ["user_1"],
        playerBIds: ["user_2"],
        bestOf: 5,
        isPrivate: false
      }
    });
    expect(createRes.statusCode).toBe(201);
    const { sessionId } = createRes.json();

    const spectatorConn = await connectWs(
      `${wsBaseUrl}/api/v1/scoreboard/live/${sessionId}`
    );
    await spectatorConn.waitForMessage((m) => m.type === "room_state");

    // Non-participant rejected with 403
    const forbiddenSides = await app.inject({
      method: "POST",
      url: `/api/v1/scoreboard/sessions/${sessionId}/switch-sides`,
      headers: { authorization: "Bearer token_user_3" }
    });
    expect(forbiddenSides.statusCode).toBe(403);

    const forbiddenServer = await app.inject({
      method: "POST",
      url: `/api/v1/scoreboard/sessions/${sessionId}/switch-server`,
      headers: { authorization: "Bearer token_user_3" }
    });
    expect(forbiddenServer.statusCode).toBe(403);

    // Owner switches sides -> 200 + spectator WS update
    const switchSidesRes = await app.inject({
      method: "POST",
      url: `/api/v1/scoreboard/sessions/${sessionId}/switch-sides`,
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(switchSidesRes.statusCode).toBe(200);
    expect(switchSidesRes.json().sidesSwapped).toBe(true);
    const wsAfterSides = await spectatorConn.waitForMessage(
      (m) =>
        m.type === "room_state" &&
        (m.room as { sidesSwapped: boolean }).sidesSwapped === true
    );
    expect((wsAfterSides.room as { sidesSwapped: boolean }).sidesSwapped).toBe(
      true
    );

    // Owner switches server -> 200 + spectator WS update
    const switchServerRes = await app.inject({
      method: "POST",
      url: `/api/v1/scoreboard/sessions/${sessionId}/switch-server`,
      headers: { authorization: "Bearer token_user_1" }
    });
    expect(switchServerRes.statusCode).toBe(200);
    expect(switchServerRes.json().currentServerSide).toBe("B");
    const wsAfterServer = await spectatorConn.waitForMessage(
      (m) =>
        m.type === "room_state" &&
        (m.room as { currentServerSide: string }).currentServerSide === "B"
    );
    expect(
      (wsAfterServer.room as { currentServerSide: string }).currentServerSide
    ).toBe("B");

    spectatorConn.ws.close();
  });

  it("handles switch_sides and switch_server over WebSocket in FIFO order after scoring points without resetting score", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/scoreboard/sessions",
      headers: { authorization: "Bearer token_user_1" },
      payload: {
        matchFormat: "SINGLES",
        playerAIds: ["user_1"],
        playerBIds: ["user_2"],
        bestOf: 5,
        isPrivate: false
      }
    });
    expect(createRes.statusCode).toBe(201);
    const { sessionId } = createRes.json();

    const ownerConn = await connectWs(
      `${wsBaseUrl}/api/v1/scoreboard/live/${sessionId}?token=token_user_1`
    );
    await ownerConn.waitForMessage((m) => m.type === "room_state");

    // Score 5-3 over WS then immediately send switch_sides and switch_server over WS
    for (let i = 0; i < 5; i++) {
      ownerConn.ws.send(JSON.stringify({ scoringSide: "A", pointsDelta: 1 }));
    }
    for (let i = 0; i < 3; i++) {
      ownerConn.ws.send(JSON.stringify({ scoringSide: "B", pointsDelta: 1 }));
    }
    ownerConn.ws.send(JSON.stringify({ action: "switch_sides" }));
    const afterSidesMsg = await ownerConn.waitForMessage(
      (m) =>
        m.type === "room_state" &&
        (m.room as { sidesSwapped: boolean }).sidesSwapped === true
    );
    expect(afterSidesMsg.room).toMatchObject({
      pointsA: 5,
      pointsB: 3,
      sidesSwapped: true
    });

    ownerConn.ws.send(JSON.stringify({ action: "switch_server" }));
    const afterServerMsg = await ownerConn.waitForMessage(
      (m) =>
        m.type === "room_state" &&
        (m.room as { initialServerSide: string }).initialServerSide === "B"
    );
    expect(afterServerMsg.room).toMatchObject({
      pointsA: 5,
      pointsB: 3,
      sidesSwapped: true,
      initialServerSide: "B",
      currentServerSide: "B"
    });

    ownerConn.ws.close();
  });
});
