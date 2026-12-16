import type { FastifyInstance } from "fastify";
import { PrismaWalletRepository } from "../wallet/wallet.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { createRoomManager, type RoomManager } from "./room.manager.js";
import { ScoreboardController } from "./scoreboard.controller.js";
import { ScoreboardGateway } from "./scoreboard.gateway.js";
import { PrismaScoreboardRepository } from "./scoreboard.repository.js";
import {
  archiveMatchRouteSchema,
  broadcastUnlockRouteSchema,
  createScoreboardSessionRouteSchema,
  finishScoreboardSessionRouteSchema,
  getScoreboardSessionRouteSchema,
  matchHistoryRouteSchema,
  recordPointRouteSchema,
  switchServerRouteSchema,
  switchSidesRouteSchema
} from "./scoreboard.schemas.js";
import { ScoreboardService } from "./scoreboard.service.js";

export type ScoreboardRoutesOptions = {
  roomManager?: RoomManager;
};

export const registerScoreboardRoutes = async (
  app: FastifyInstance,
  opts: ScoreboardRoutesOptions = {}
): Promise<void> => {
  const roomManager =
    opts.roomManager ?? createRoomManager(app.config?.REDIS_URL);
  const scoreboardRepository = new PrismaScoreboardRepository(app.prisma);
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const walletService = new WalletService(walletRepository);
  const scoreboardService = new ScoreboardService(
    roomManager,
    scoreboardRepository,
    walletService
  );
  const gateway = new ScoreboardGateway(app, scoreboardService);
  const controller = new ScoreboardController(scoreboardService, gateway);

  app.addHook("onClose", async () => {
    await roomManager.close();
  });

  app.get<{ Params: { id: string } }>(
    "/sessions/:id",
    {
      preHandler: app.optionalAuth,
      schema: getScoreboardSessionRouteSchema
    },
    controller.getSession
  );

  app.get<{ Params: { id: string } }>(
    "/live/:id",
    { websocket: true },
    (socket, request) => {
      void gateway.handleConnection(socket, request, request.params.id);
    }
  );

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.post(
      "/sessions",
      {
        schema: createScoreboardSessionRouteSchema
      },
      controller.createSession
    );

    protectedApp.post(
      "/sessions/:id/points",
      {
        schema: recordPointRouteSchema
      },
      controller.recordPoint
    );

    protectedApp.post(
      "/sessions/:id/broadcast-unlock",
      {
        schema: broadcastUnlockRouteSchema
      },
      controller.unlockBroadcast
    );

    protectedApp.post(
      "/sessions/:id/switch-sides",
      {
        schema: switchSidesRouteSchema
      },
      controller.switchSides
    );

    protectedApp.post(
      "/sessions/:id/switch-server",
      {
        schema: switchServerRouteSchema
      },
      controller.switchServer
    );

    protectedApp.post(
      "/sessions/:id/finish",
      {
        schema: finishScoreboardSessionRouteSchema
      },
      controller.finishSession
    );

    protectedApp.get(
      "/history",
      {
        schema: matchHistoryRouteSchema
      },
      controller.getMatchHistory
    );

    protectedApp.post(
      "/history/:matchId/archive",
      {
        schema: archiveMatchRouteSchema
      },
      controller.archiveMatch
    );
  });
};
