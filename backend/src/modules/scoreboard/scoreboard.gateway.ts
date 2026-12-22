import type { FastifyInstance, FastifyRequest } from "fastify";
import type { WebSocket } from "ws";
import {
  scoreboardPointEventSchema,
  scoreboardWsControlEventSchema
} from "./scoreboard.schemas.js";
import {
  type ScoreboardService
} from "./scoreboard.service.js";
import {
  FREE_PUBLIC_SPECTATOR_LIMIT,
  MAX_CONTROLLERS_PER_MATCH,
  MAX_SPECTATORS_PER_MATCH,
  MAX_TOTAL_WS_CONNECTIONS,
  MAX_WS_CONNECTIONS_PER_IP,
  WS_HEARTBEAT_INTERVAL_MS,
  WS_RATE_LIMIT_MAX_MESSAGES,
  WS_RATE_LIMIT_WINDOW_MS
} from "./scoreboard.types.js";

type RoomSubscriber = {
  socket: WebSocket;
  userId: string | null;
  isParticipantOrOwner: boolean;
  delegated: boolean;
  ip: string;
  isAlive: boolean;
  messageCount: number;
  rateWindowStart: number;
  cleanup: () => void;
};

const extractClientIp = (request: FastifyRequest): string => {
  const forwarded = request.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.ip || "unknown";
};

const extractWsToken = (request: FastifyRequest): string | null => {
  const query = request.query as Record<string, unknown> | undefined;
  const queryToken = typeof query?.token === "string" ? query.token.trim() : "";
  if (queryToken) {
    return queryToken;
  }

  const authHeader = request.headers.authorization;
  if (typeof authHeader === "string") {
    const [scheme, token] = authHeader.trim().split(/\s+/);
    if (scheme?.toLowerCase() === "bearer" && token) {
      return token;
    }
  }

  return null;
};

export class ScoreboardGateway {
  private readonly rooms = new Map<string, Set<RoomSubscriber>>();
  private readonly connectionsByIp = new Map<string, number>();
  private totalConnections = 0;
  private readonly heartbeatTimer: ReturnType<typeof setInterval>;

  public constructor(
    private readonly app: FastifyInstance,
    private readonly scoreboardService: ScoreboardService
  ) {
    this.heartbeatTimer = setInterval(() => {
      this.runHeartbeat();
    }, WS_HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref?.();

    this.app.addHook("onClose", async () => {
      clearInterval(this.heartbeatTimer);
    });
  }

  private runHeartbeat(): void {
    for (const [sessionId, subscribers] of this.rooms) {
      for (const subscriber of Array.from(subscribers)) {
        if (!subscriber.isAlive) {
          subscriber.cleanup();
          subscriber.socket.terminate();
          continue;
        }
        subscriber.isAlive = false;
        if (subscriber.socket.readyState === subscriber.socket.OPEN) {
          subscriber.socket.ping();
          if (subscriber.delegated) void this.checkDelegatedSubscription(sessionId, subscriber);
        }
      }
    }
  }

  public handleConnection = async (
    socket: WebSocket,
    request: FastifyRequest,
    sessionId: string
  ): Promise<void> => {
    const ip = extractClientIp(request);
    const currentIpCount = this.connectionsByIp.get(ip) ?? 0;

    if (
      this.totalConnections >= MAX_TOTAL_WS_CONNECTIONS ||
      currentIpCount >= MAX_WS_CONNECTIONS_PER_IP
    ) {
      socket.close(4029, "Connection limit reached");
      return;
    }

    const token = extractWsToken(request);
    let userId: string | null = null;

    if (token) {
      try {
        const authUser = await this.app.authenticateToken(token);
        userId = authUser.userId;
      } catch {
        socket.close(4003, "Unauthorized");
        return;
      }
    }

    let room;
    try {
      room = await this.scoreboardService.getSession(
        sessionId,
        userId ?? undefined
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "statusCode" in error &&
        error.statusCode === 403
      ) {
        socket.close(4003, "Unauthorized");
        return;
      }

      socket.close(4004, "Room not found");
      return;
    }

    const isParticipantOrOwner = room.canControl === true;

    if (room.isPrivate && !isParticipantOrOwner) {
      socket.close(4003, "Unauthorized");
      return;
    }

    // Re-check global & per-IP limits after async calls before registering slot
    const latestIpCount = this.connectionsByIp.get(ip) ?? 0;
    if (
      this.totalConnections >= MAX_TOTAL_WS_CONNECTIONS ||
      latestIpCount >= MAX_WS_CONNECTIONS_PER_IP
    ) {
      socket.close(4029, "Connection limit reached");
      return;
    }

    const subscribers = this.rooms.get(sessionId) ?? new Set<RoomSubscriber>();
    let activeControllerCount = 0;
    let activeSpectatorCount = 0;
    for (const sub of subscribers) {
      if (sub.isParticipantOrOwner) {
        activeControllerCount += 1;
      } else {
        activeSpectatorCount += 1;
      }
    }

    if (isParticipantOrOwner) {
      if (activeControllerCount >= MAX_CONTROLLERS_PER_MATCH) {
        socket.close(4008, "Controller limit reached");
        return;
      }
    } else {
      const spectatorLimit = room.broadcastUnlocked
        ? MAX_SPECTATORS_PER_MATCH
        : FREE_PUBLIC_SPECTATOR_LIMIT;
      if (activeSpectatorCount >= spectatorLimit) {
        socket.close(4008, "Broadcast limit reached");
        return;
      }
    }

    let cleanedUp = false;
    const subscriber: RoomSubscriber = {
      socket,
      userId,
      isParticipantOrOwner,
      delegated: Boolean(room.delegatedTournamentMatchId),
      ip,
      isAlive: true,
      messageCount: 0,
      rateWindowStart: Date.now(),
      cleanup: () => {
        if (cleanedUp) return;
        cleanedUp = true;

        const currentRoom = this.rooms.get(sessionId);
        if (currentRoom?.delete(subscriber) && currentRoom.size === 0) {
          this.rooms.delete(sessionId);
        }

        if (this.totalConnections > 0) {
          this.totalConnections -= 1;
        }
        const nextIpCount = (this.connectionsByIp.get(ip) ?? 1) - 1;
        if (nextIpCount <= 0) {
          this.connectionsByIp.delete(ip);
        } else {
          this.connectionsByIp.set(ip, nextIpCount);
        }
      }
    };

    subscribers.add(subscriber);
    this.rooms.set(sessionId, subscribers);
    this.totalConnections += 1;
    this.connectionsByIp.set(ip, latestIpCount + 1);

    socket.on("pong", () => {
      subscriber.isAlive = true;
    });

    socket.send(
      JSON.stringify({
        type: "room_state",
        room: {
          ...room,
          canControl: isParticipantOrOwner
        }
      })
    );

    let messageQueue = Promise.resolve();
    const handleSocketMessage = async (rawMessage: unknown): Promise<void> => {
      if (!userId) {
        socket.send(
          JSON.stringify({
            type: "error",
            code: "UNAUTHORIZED_SCOREBOARD_ACTION"
          })
        );
        return;
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(String(rawMessage));
      } catch {
        socket.send(
          JSON.stringify({
            type: "error",
            code: "VALIDATION_ERROR"
          })
        );
        return;
      }

      const parsedControl = scoreboardWsControlEventSchema.safeParse(parsedJson);
      if (parsedControl.success) {
        try {
          const updatedRoom =
            parsedControl.data.action === "switch_sides"
              ? await this.scoreboardService.switchSides(sessionId, userId)
              : await this.scoreboardService.switchServer(sessionId, userId);

          this.broadcastToRoom(sessionId, {
            type: "room_state",
            room: updatedRoom
          });
        } catch (error) {
          const code =
            typeof error === "object" && error !== null && "code" in error
              ? String(error.code)
              : "INTERNAL_SERVER_ERROR";
          socket.send(JSON.stringify({ type: "error", code }));
        }
        return;
      }

      const parsedEvent = scoreboardPointEventSchema.safeParse(parsedJson);
      if (!parsedEvent.success) {
        socket.send(
          JSON.stringify({
            type: "error",
            code: "VALIDATION_ERROR"
          })
        );
        return;
      }

      try {
        const result = await this.scoreboardService.handlePointScored(
          sessionId,
          parsedEvent.data.scoringSide,
          parsedEvent.data.pointsDelta,
          userId
        );

        this.broadcastToRoom(sessionId, {
          type: "point_scored",
          room: result.room
        });

        if (result.setFinished && result.completedSet) {
          this.broadcastToRoom(sessionId, {
            type: "set_finished",
            set: result.completedSet,
            room: result.room
          });
        }
      } catch (error) {
        const code =
          typeof error === "object" && error !== null && "code" in error
            ? String(error.code)
            : "INTERNAL_SERVER_ERROR";
        socket.send(JSON.stringify({ type: "error", code }));
      }
    };

    socket.on("message", (rawMessage) => {
      const now = Date.now();
      if (now - subscriber.rateWindowStart >= WS_RATE_LIMIT_WINDOW_MS) {
        subscriber.rateWindowStart = now;
        subscriber.messageCount = 0;
      }
      subscriber.messageCount += 1;
      if (subscriber.messageCount > WS_RATE_LIMIT_MAX_MESSAGES) {
        subscriber.cleanup();
        socket.close(4029, "Rate limit exceeded");
        return;
      }

      if (!subscriber.isParticipantOrOwner) {
        if (socket.readyState === socket.OPEN) {
          socket.send(
            JSON.stringify({
              type: "error",
              code: "UNAUTHORIZED_SCOREBOARD_ACTION"
            })
          );
        }
        return;
      }

      messageQueue = messageQueue.then(() =>
        handleSocketMessage(
          Buffer.isBuffer(rawMessage)
            ? rawMessage.toString("utf8")
            : rawMessage
        )
      );
    });

    socket.on("close", () => {
      subscriber.cleanup();
    });

    socket.on("error", () => {
      subscriber.cleanup();
    });
  };

  public broadcastToRoom(
    sessionId: string,
    payload: Record<string, unknown>
  ): void {
    const subscribers = this.rooms.get(sessionId);
    if (!subscribers || subscribers.size === 0) {
      return;
    }

    const encoded = JSON.stringify(payload);
    for (const subscriber of subscribers) {
      if (subscriber.delegated) {
        void this.checkDelegatedSubscription(sessionId, subscriber).then((allowed) => {
          if (allowed && subscriber.socket.readyState === subscriber.socket.OPEN) subscriber.socket.send(encoded);
        });
      } else if (subscriber.socket.readyState === subscriber.socket.OPEN) {
        subscriber.socket.send(encoded);
      }
    }
  }

  private async checkDelegatedSubscription(sessionId: string, subscriber: RoomSubscriber) {
    try {
      const room = await this.scoreboardService.getSession(sessionId, subscriber.userId ?? undefined);
      if (room.canControl) return true;
    } catch {
      // Close the socket when the assignment is removed or the room has ended.
    }
    subscriber.cleanup();
    if (subscriber.socket.readyState === subscriber.socket.OPEN) subscriber.socket.close(4003, "Unauthorized");
    return false;
  }

  public closeRoom(sessionId: string): void {
    const subscribers = this.rooms.get(sessionId);
    if (!subscribers) {
      return;
    }

    for (const subscriber of Array.from(subscribers)) {
      subscriber.cleanup();
      if (subscriber.socket.readyState === subscriber.socket.OPEN) {
        subscriber.socket.close(1000, "Session finished");
      }
    }
    this.rooms.delete(sessionId);
  }
}
