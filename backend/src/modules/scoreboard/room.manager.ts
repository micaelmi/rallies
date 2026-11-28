import { Redis } from "ioredis";
import {
  ROOM_TTL_SECONDS,
  type EphemeralRoomState,
  type ScoringSide
} from "./scoreboard.types.js";

const roomKey = (sessionId: string): string => `room:${sessionId}`;

export interface RoomManager {
  createRoom(
    sessionId: string,
    initialState: EphemeralRoomState
  ): Promise<EphemeralRoomState>;
  getRoomState(sessionId: string): Promise<EphemeralRoomState | null>;
  saveRoomState(
    sessionId: string,
    state: EphemeralRoomState
  ): Promise<EphemeralRoomState>;
  updateRoomScore(
    sessionId: string,
    side: ScoringSide,
    delta: number
  ): Promise<EphemeralRoomState | null>;
  deleteRoom(sessionId: string): Promise<void>;
  close(): Promise<void>;
}

type StoredMemoryRoom = {
  state: EphemeralRoomState;
  expiresAtMs: number;
};

export class InMemoryRoomManager implements RoomManager {
  private readonly rooms = new Map<string, StoredMemoryRoom>();

  public constructor(private readonly ttlSeconds = ROOM_TTL_SECONDS) {}

  public async createRoom(
    sessionId: string,
    initialState: EphemeralRoomState
  ): Promise<EphemeralRoomState> {
    this.rooms.set(roomKey(sessionId), {
      state: structuredClone(initialState),
      expiresAtMs: Date.now() + this.ttlSeconds * 1000
    });
    return structuredClone(initialState);
  }

  public async getRoomState(
    sessionId: string
  ): Promise<EphemeralRoomState | null> {
    const key = roomKey(sessionId);
    const entry = this.rooms.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAtMs) {
      this.rooms.delete(key);
      return null;
    }

    return structuredClone(entry.state);
  }

  public async saveRoomState(
    sessionId: string,
    state: EphemeralRoomState
  ): Promise<EphemeralRoomState> {
    this.rooms.set(roomKey(sessionId), {
      state: structuredClone(state),
      expiresAtMs: Date.now() + this.ttlSeconds * 1000
    });
    return structuredClone(state);
  }

  public async updateRoomScore(
    sessionId: string,
    side: ScoringSide,
    delta: number
  ): Promise<EphemeralRoomState | null> {
    const current = await this.getRoomState(sessionId);
    if (!current) {
      return null;
    }

    const next: EphemeralRoomState = {
      ...current,
      pointsA:
        side === "A" ? Math.max(0, current.pointsA + delta) : current.pointsA,
      pointsB:
        side === "B" ? Math.max(0, current.pointsB + delta) : current.pointsB,
      updatedAt: new Date().toISOString()
    };

    return this.saveRoomState(sessionId, next);
  }

  public async deleteRoom(sessionId: string): Promise<void> {
    this.rooms.delete(roomKey(sessionId));
  }

  public async close(): Promise<void> {
    this.rooms.clear();
  }
}

export class RedisRoomManager implements RoomManager {
  private readonly redis: Redis;

  public constructor(
    redisUrl: string,
    private readonly ttlSeconds = ROOM_TTL_SECONDS
  ) {
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      lazyConnect: true
    });
  }

  public async createRoom(
    sessionId: string,
    initialState: EphemeralRoomState
  ): Promise<EphemeralRoomState> {
    await this.redis.set(
      roomKey(sessionId),
      JSON.stringify(initialState),
      "EX",
      this.ttlSeconds
    );
    return structuredClone(initialState);
  }

  public async getRoomState(
    sessionId: string
  ): Promise<EphemeralRoomState | null> {
    const raw = await this.redis.get(roomKey(sessionId));
    if (!raw) {
      return null;
    }

    return JSON.parse(raw) as EphemeralRoomState;
  }

  public async saveRoomState(
    sessionId: string,
    state: EphemeralRoomState
  ): Promise<EphemeralRoomState> {
    await this.redis.set(
      roomKey(sessionId),
      JSON.stringify(state),
      "EX",
      this.ttlSeconds
    );
    return structuredClone(state);
  }

  public async updateRoomScore(
    sessionId: string,
    side: ScoringSide,
    delta: number
  ): Promise<EphemeralRoomState | null> {
    const current = await this.getRoomState(sessionId);
    if (!current) {
      return null;
    }

    const next: EphemeralRoomState = {
      ...current,
      pointsA:
        side === "A" ? Math.max(0, current.pointsA + delta) : current.pointsA,
      pointsB:
        side === "B" ? Math.max(0, current.pointsB + delta) : current.pointsB,
      updatedAt: new Date().toISOString()
    };

    return this.saveRoomState(sessionId, next);
  }

  public async deleteRoom(sessionId: string): Promise<void> {
    await this.redis.del(roomKey(sessionId));
  }

  public async close(): Promise<void> {
    await this.redis.quit();
  }
}

export const createRoomManager = (redisUrl?: string): RoomManager =>
  redisUrl ? new RedisRoomManager(redisUrl) : new InMemoryRoomManager();
