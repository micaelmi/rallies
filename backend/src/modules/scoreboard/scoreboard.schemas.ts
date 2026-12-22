import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import {
  MATCH_FORMATS,
  SCOREBOARD_SESSION_STATUSES,
  SCORING_SIDES
} from "./scoreboard.types.js";

export const scoreboardAuthenticatedHeadersSchema = localeHeaderSchema.extend({
  authorization: z.string().min(1).optional()
});

export const MatchFormatEnum = z.enum(MATCH_FORMATS);
export const ScoringSideEnum = z.enum(SCORING_SIDES);
export const ScoreboardSessionStatusEnum = z.enum(SCOREBOARD_SESSION_STATUSES);

export const createScoreboardSessionSchema = z
  .object({
    matchFormat: MatchFormatEnum,
    playerAIds: z.array(z.string().trim().min(1).max(191)).min(1).max(2),
    playerBIds: z.array(z.string().trim().min(1).max(191)).min(1).max(2),
    playerANames: z.array(z.string().trim().min(1).max(120)).min(1).max(2).optional(),
    playerBNames: z.array(z.string().trim().min(1).max(120)).min(1).max(2).optional(),
    bestOf: z
      .number()
      .int()
      .min(1)
      .max(7)
      .refine((n) => n % 2 === 1, { message: "bestOf must be an odd number." })
      .default(5),
    isPrivate: z.boolean().default(true),
    idempotencyKey: z.uuid({ version: "v4" }).optional(),
    tournamentMatchId: z.string().trim().min(1).max(191).optional()
  })
  .strict()
  .superRefine((value, ctx) => {
    const expectedPerSide = value.matchFormat === "SINGLES" ? 1 : 2;
    if (
      value.playerAIds.length !== expectedPerSide ||
      value.playerBIds.length !== expectedPerSide
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          value.matchFormat === "SINGLES"
            ? "SINGLES requires exactly 1 player per side (2 total)."
            : "DOUBLES requires exactly 2 players per side (4 total).",
        path: ["playerAIds"]
      });
    }
  });

export const scoreboardSessionIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(191)
});

export const scoreboardPointEventSchema = z
  .object({
    scoringSide: ScoringSideEnum,
    pointsDelta: z.union([z.literal(1), z.literal(-1)]),
    timestamp: z.iso.datetime().optional()
  })
  .strict();

export const scoreboardWsControlEventSchema = z
  .object({
    action: z.enum(["switch_sides", "switch_server"])
  })
  .strict();

export const broadcastUnlockBodySchema = z
  .object({
    idempotencyKey: z.uuid({ version: "v4" })
  })
  .strict();

export const completedGameSchema = z.object({
  gameNumber: z.number().int().positive(),
  team1Points: z.number().int().nonnegative(),
  team2Points: z.number().int().nonnegative()
});

export const finishAndSaveMatchSchema = z
  .object({
    finalScoreA: z.number().int().nonnegative().optional(),
    finalScoreB: z.number().int().nonnegative().optional(),
    setsData: z.array(completedGameSchema).optional()
  })
  .strict();

export const matchHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .strict();

export const roomStateResponseSchema = z.object({
  sessionId: z.string(),
  ownerId: z.string(),
  matchFormat: MatchFormatEnum,
  bestOf: z.number().int().positive(),
  isPrivate: z.boolean(),
  broadcastUnlocked: z.boolean(),
  status: ScoreboardSessionStatusEnum,
  playerAIds: z.array(z.string()),
  playerBIds: z.array(z.string()),
  playerANames: z.array(z.string()),
  playerBNames: z.array(z.string()),
  currentGameNumber: z.number().int().positive(),
  pointsA: z.number().int().nonnegative(),
  pointsB: z.number().int().nonnegative(),
  setsWonA: z.number().int().nonnegative(),
  setsWonB: z.number().int().nonnegative(),
  completedGames: z.array(completedGameSchema),
  initialServerSide: ScoringSideEnum,
  currentServerSide: ScoringSideEnum,
  sidesSwapped: z.boolean().default(false),
  canControl: z.boolean().optional(),
  isDeuce: z.boolean(),
  gamePointSide: ScoringSideEnum.nullable(),
  matchPointSide: ScoringSideEnum.nullable(),
  matchWinnerSide: ScoringSideEnum.nullable(),
  updatedAt: z.string()
});

export const startDelegatedScoreboardRouteSchema = {
  params: z.object({ tournamentId: z.string().min(1).max(191), matchId: z.string().min(1).max(191) }),
  response: {
    200: z.object({ sessionId: z.string() }),
    403: errorResponseSchema,
    409: errorResponseSchema
  }
};

export const pointUpdateResponseSchema = z.object({
  room: roomStateResponseSchema,
  setFinished: z.boolean(),
  completedSet: completedGameSchema.nullable()
});

export const finishMatchResponseSchema = z.object({
  matchId: z.string().nullable(),
  saved: z.boolean(),
  sessionId: z.string(),
  finalScoreA: z.number().int().nonnegative(),
  finalScoreB: z.number().int().nonnegative(),
  games: z.array(completedGameSchema)
});

export const archiveMatchParamsSchema = z.object({
  matchId: z.string().trim().min(1).max(191)
});

export const archiveMatchResponseSchema = z.object({
  matchId: z.string(),
  archived: z.literal(true)
});

export const matchParticipantHistorySchema = z.object({
  id: z.string(),
  team: z.number().int(),
  position: z.number().int().nullable(),
  participantType: z.enum(["USER", "GUEST"]),
  userId: z.string().nullable(),
  displayName: z.string()
});

export const matchHistoryItemSchema = z.object({
  id: z.string(),
  format: MatchFormatEnum,
  bestOf: z.number().int(),
  status: z.string(),
  createdAt: z.date(),
  participants: z.array(matchParticipantHistorySchema),
  games: z.array(completedGameSchema)
});

export const matchHistoryResponseSchema = z.object({
  items: z.array(matchHistoryItemSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative()
});

const protectedScoreboardRouteBaseSchema = {
  tags: ["scoreboard"],
  headers: scoreboardAuthenticatedHeadersSchema,
  security: [{ bearerAuth: [] }]
};

export const createScoreboardSessionRouteSchema = {
  ...protectedScoreboardRouteBaseSchema,
  summary: "Create an ephemeral live scoreboard session",
  description:
    "Creates an ephemeral scoreboard room in Redis/memory without writing intermediate state to PostgreSQL.",
  body: createScoreboardSessionSchema,
  response: {
    201: roomStateResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const getScoreboardSessionRouteSchema = {
  tags: ["scoreboard"],
  headers: scoreboardAuthenticatedHeadersSchema,
  summary: "Get live scoreboard session state",
  description:
    "Returns current ephemeral scoreboard room state; private rooms require owner or participant auth.",
  params: scoreboardSessionIdParamsSchema,
  response: {
    200: roomStateResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const recordPointRouteSchema = {
  ...protectedScoreboardRouteBaseSchema,
  summary: "Update live scoreboard points",
  description:
    "Applies +1 or -1 point updates in the ephemeral room store and broadcasts via WebSocket.",
  params: scoreboardSessionIdParamsSchema,
  body: scoreboardPointEventSchema,
  response: {
    200: pointUpdateResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const broadcastUnlockRouteSchema = {
  ...protectedScoreboardRouteBaseSchema,
  summary: "Unlock public broadcast for a scoreboard room",
  description:
    "Consumes wallet credits idempotently to remove private restrictions and spectator limits.",
  params: scoreboardSessionIdParamsSchema,
  body: broadcastUnlockBodySchema,
  response: {
    200: roomStateResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const switchSidesRouteSchema = {
  ...protectedScoreboardRouteBaseSchema,
  summary: "Swap left/right court sides in a live scoreboard room",
  description:
    "Toggles sidesSwapped in the ephemeral scoreboard room and broadcasts the updated state.",
  params: scoreboardSessionIdParamsSchema,
  response: {
    200: roomStateResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const switchServerRouteSchema = {
  ...protectedScoreboardRouteBaseSchema,
  summary: "Switch active serve side in a live scoreboard room",
  description:
    "Flips the set's initial server side, recomputes currentServerSide, and broadcasts the updated state.",
  params: scoreboardSessionIdParamsSchema,
  response: {
    200: roomStateResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const finishScoreboardSessionRouteSchema = {
  ...protectedScoreboardRouteBaseSchema,
  summary: "Finish and persist scoreboard match to durable history",
  description:
    "Reads final state from the ephemeral room, writes durable Match/Game/ScoreboardSession records in one PostgreSQL transaction, and clears the ephemeral room.",
  params: scoreboardSessionIdParamsSchema,
  body: finishAndSaveMatchSchema,
  response: {
    200: finishMatchResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const matchHistoryRouteSchema = {
  ...protectedScoreboardRouteBaseSchema,
  summary: "Get durable match history for the authenticated user",
  description:
    "Returns paginated finished matches from PostgreSQL where the user is creator or participant.",
  querystring: matchHistoryQuerySchema,
  response: {
    200: matchHistoryResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const archiveMatchRouteSchema = {
  ...protectedScoreboardRouteBaseSchema,
  summary: "Archive a match from the authenticated user's history",
  description:
    "Marks an owned or participated finished match as archived for the current user so it no longer appears in their match history list.",
  params: archiveMatchParamsSchema,
  response: {
    200: archiveMatchResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    500: errorResponseSchema
  }
};
