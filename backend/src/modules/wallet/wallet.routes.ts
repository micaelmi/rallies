import type { FastifyInstance } from "fastify";
import { WALLET_RATE_LIMIT } from "../../plugins/rate-limit.js";
import { PrismaProfilesRepository } from "../profiles/profiles.repository.js";
import { ProfilesService } from "../profiles/profiles.service.js";
import { WalletController } from "./wallet.controller.js";
import { PrismaWalletRepository } from "./wallet.repository.js";
import {
  getWalletBalanceRouteSchema,
  getWalletHistoryRouteSchema,
  transferCreditsRouteSchema
} from "./wallet.schemas.js";
import { WalletService } from "./wallet.service.js";

export const registerWalletRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const profilesRepository = new PrismaProfilesRepository(app.prisma);
  const profilesService = new ProfilesService(profilesRepository);
  const walletService = new WalletService(walletRepository, profilesService);
  const walletController = new WalletController(walletService);

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.get(
      "/balance",
      {
        schema: getWalletBalanceRouteSchema,
        config: { rateLimit: WALLET_RATE_LIMIT }
      },
      walletController.getBalance
    );

    protectedApp.get(
      "/history",
      {
        schema: getWalletHistoryRouteSchema,
        config: { rateLimit: WALLET_RATE_LIMIT }
      },
      walletController.getHistory
    );

    protectedApp.post(
      "/transfer",
      {
        schema: transferCreditsRouteSchema,
        config: { rateLimit: WALLET_RATE_LIMIT }
      },
      walletController.transferCredits
    );
  });
};
