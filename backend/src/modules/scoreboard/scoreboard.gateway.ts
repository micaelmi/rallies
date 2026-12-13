import type { FastifyInstance, FastifyRequest } from "fastify";
import type { WebSocket } from "ws";
import {
  scoreboardPointEventSchema,
  scoreboardWsControlEventSchema
} from "./scoreboard.schemas.js";
import {
  isAuthorizedRoomActor,
  type ScoreboardService
} from "./scoreboard.service.js";
import { FREE_PUBLIC_SPECTATOR_LIMIT } from "./scoreboard.types.js";

type RoomSubscriber = {
  socket: WebSocket;
  userId: string | null;
  isParticipantOrOwner: boolean;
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

  public constructor(
    private readonly app: FastifyInstance,
    private readonly scoreboardService: ScoreboardService
  ) {}

  public handleConnection = async (
    socket: WebSocket,
    request: FastifyRequest,
    sessionId: string
  ): Promise<void> => {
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

    const isParticipantOrOwner = Boolean(
      userId && isAuthorizedRoomActor(room, userId)
    );

    if (room.isPrivate && !isParticipantOrOwner) {
      socket.close(4003, "Unauthorized");
      return;
    }

    const subscribers = this.rooms.get(sessionId) ?? new Set<RoomSubscriber>();
    const activeSpectatorCount = Array.from(subscribers).filter(
      (sub) => !sub.isParticipantOrOwner
    ).length;

    if (
      !room.broadcastUnlocked &&
      !isParticipantOrOwner &&
      activeSpectatorCount >= FREE_PUBLIC_SPECTATOR_LIMIT
    ) {
      socket.close(4008, "Broadcast limit reached");
      return;
    }

    const subscriber: RoomSubscriber = {
      socket,
      userId,
      isParticipantOrOwner
    };
    subscribers.add(subscriber);
    this.rooms.set(sessionId, subscribers);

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
      messageQueue = messageQueue.then(() =>
        handleSocketMessage(
          Buffer.isBuffer(rawMessage)
            ? rawMessage.toString("utf8")
            : rawMessage
        )
      );
    });

    socket.on("close", () => {
      const current = this.rooms.get(sessionId);
      if (!current) return;
      current.delete(subscriber);
      if (current.size === 0) {
        this.rooms.delete(sessionId);
      }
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
      if (subscriber.socket.readyState === subscriber.socket.OPEN) {
        subscriber.socket.send(encoded);
      }
    }
  }

  public closeRoom(sessionId: string): void {
    const subscribers = this.rooms.get(sessionId);
    if (!subscribers) {
      return;
    }

    for (const subscriber of subscribers) {
      if (subscriber.socket.readyState === subscriber.socket.OPEN) {
        subscriber.socket.close(1000, "Session finished");
      }
    }
    this.rooms.delete(sessionId);
  }
}
