# Realtime Scoreboard & WebSocket Gateway

The Rallies Scoreboard separates **ephemeral live room state** (`RoomManager`: Redis when `REDIS_URL` is configured, with a 24-hour sliding TTL in-memory fallback for local/test environments) from **durable match history** (PostgreSQL `Match`, `MatchParticipant`, `Game`, and `ScoreboardSession` tables).

## Environment Configuration

Configure `REDIS_URL` in `backend/.env` (see [backend/.env.example](../backend/.env.example)):

```env
REDIS_URL=redis://localhost:6379
```

When `REDIS_URL` is omitted, the backend automatically uses `InMemoryRoomManager` with the same 24-hour TTL (`86400` seconds).

## WebSocket Endpoint

- **URL:** `ws://localhost:3344/api/v1/scoreboard/live/:sessionId` (or `wss://.../api/v1/scoreboard/live/:sessionId` in production)
- **Authentication:** Optional for public rooms (`isPrivate: false`), required for private rooms (`isPrivate: true`) and for emitting point updates. Pass the Clerk JWT via `?token=<jwt>` query parameter or `Authorization: Bearer <jwt>` header.

### Close Codes

| Code | Meaning |
| :--- | :--- |
| `1000` | Session finished normally (`finishAndSave`) |
| `4003` | `Unauthorized` — invalid token, or non-owner/non-participant subscribing to a private room |
| `4004` | `Room not found` — session expired or does not exist |
| `4008` | `Broadcast limit reached` — public spectator limit (`5`) reached without `broadcast-unlock` |

### JSON Event Frames

**Client → Server (authenticated owner or participant only):**
```json
{
  "scoringSide": "A",
  "pointsDelta": 1,
  "timestamp": "2026-11-28T15:00:00.000Z"
}
```

**Server → Clients:**
- `room_state`: Sent immediately upon WebSocket connection (`{ type: "room_state", room }`)
- `point_scored`: Broadcast on every `+1` / `-1` score update (`{ type: "point_scored", room }`)
- `set_finished`: Broadcast when a set completes under ITTF rules (`>= 11` with `>= 2` lead) (`{ type: "set_finished", set, room }`)
- `broadcast_unlocked`: Broadcast when `POST /api/v1/scoreboard/sessions/:id/broadcast-unlock` unlocks public streaming (`{ type: "broadcast_unlocked", room }`)
- `match_finished`: Broadcast when `POST /api/v1/scoreboard/sessions/:id/finish` persists the match to PostgreSQL (`{ type: "match_finished", match }`)
