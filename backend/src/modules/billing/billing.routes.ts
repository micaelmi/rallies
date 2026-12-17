import type { FastifyInstance } from "fastify";
import { WEBHOOK_RATE_LIMIT } from "../../plugins/rate-limit.js";
import { PrismaWalletRepository } from "../wallet/wallet.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { BillingController } from "./billing.controller.js";
import { PrismaBillingRepository } from "./billing.repository.js";
import {
  createCheckoutSessionRouteSchema,
  createPortalSessionRouteSchema,
  getBillingStatusRouteSchema,
  listBillingPackagesRouteSchema,
  listBillingPaymentsRouteSchema,
  requestBillingRefundRouteSchema,
  stripeWebhookRouteSchema,
  syncCheckoutSessionRouteSchema
} from "./billing.schemas.js";
import { BillingService } from "./billing.service.js";
import type { StripeClientAdapter } from "./billing.types.js";

export type BillingRoutesOptions = {
  stripeAdapter?: StripeClientAdapter;
};

const createBillingController = (
  app: FastifyInstance,
  stripeAdapter?: StripeClientAdapter
): BillingController => {
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const walletService = new WalletService(walletRepository);
  const billingRepository = new PrismaBillingRepository(app.prisma);
  const frontendUrl =
    app.config?.FRONTEND_URL ??
    app.config?.CORS_ORIGIN?.split(",")[0]?.trim() ??
    "http://localhost:3000";

  const billingService = new BillingService(
    walletService,
    {
      secretKey: app.config?.STRIPE_SECRET_KEY,
      webhookSecret: app.config?.STRIPE_WEBHOOK_SECRET,
      frontendUrl,
      priceIds: {
        starter: app.config?.STRIPE_PRICE_ID_STARTER,
        pro: app.config?.STRIPE_PRICE_ID_PRO,
        organizer: app.config?.STRIPE_PRICE_ID_ORGANIZER,
        clubPass: app.config?.STRIPE_PRICE_ID_CLUB_PASS
      }
    },
    billingRepository,
    stripeAdapter
  );

  return new BillingController(billingService);
};

export const registerBillingRoutes = async (
  app: FastifyInstance,
  opts: BillingRoutesOptions = {}
): Promise<void> => {
  const billingController = createBillingController(app, opts.stripeAdapter);

  app.get(
    "/packages",
    {
      schema: listBillingPackagesRouteSchema
    },
    billingController.listPackages
  );

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.get(
      "/status",
      {
        schema: getBillingStatusRouteSchema
      },
      billingController.getBillingStatus
    );

    protectedApp.get(
      "/payments",
      {
        schema: listBillingPaymentsRouteSchema
      },
      billingController.listPayments
    );

    protectedApp.post(
      "/payments/:paymentId/refund-request",
      {
        schema: requestBillingRefundRouteSchema
      },
      billingController.requestRefund
    );

    protectedApp.post(
      "/checkout-sessions",
      {
        schema: createCheckoutSessionRouteSchema
      },
      billingController.createCheckoutSession
    );

    protectedApp.post(
      "/checkout-sessions/:sessionId/sync",
      {
        schema: syncCheckoutSessionRouteSchema
      },
      billingController.syncCheckoutSession
    );

    protectedApp.post(
      "/portal-session",
      {
        schema: createPortalSessionRouteSchema
      },
      billingController.createPortalSession
    );
  });
};

export const registerStripeWebhookRoutes = async (
  app: FastifyInstance,
  opts: BillingRoutesOptions = {}
): Promise<void> => {
  const billingController = createBillingController(app, opts.stripeAdapter);

  app.post(
    "/stripe",
    {
      schema: stripeWebhookRouteSchema,
      config: {
        rawBody: true,
        rateLimit: WEBHOOK_RATE_LIMIT
      }
    },
    billingController.handleStripeWebhook
  );
};
