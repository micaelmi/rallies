import type { FastifyInstance } from "fastify";
import { registerAdminRoutes } from "../modules/admin/admin.routes.js";
import {
  registerBillingRoutes,
  registerStripeWebhookRoutes
} from "../modules/billing/billing.routes.js";
import { registerClubsRoutes } from "../modules/clubs/clubs.routes.js";
import { registerEventsRoutes } from "../modules/events/events.routes.js";
import { registerIdentityRoutes } from "../modules/identity/identity.routes.js";
import { registerLeaguesRoutes } from "../modules/leagues/leagues.routes.js";
import { registerNotificationsRoutes } from "../modules/notifications/notifications.routes.js";
import { registerProfilesRoutes } from "../modules/profiles/profiles.routes.js";
import { registerScoreboardRoutes } from "../modules/scoreboard/scoreboard.routes.js";
import { registerSupportRoutes } from "../modules/support/support.routes.js";
import { registerTournamentsRoutes } from "../modules/tournaments/tournaments.routes.js";
import { registerUploadsRoutes } from "../modules/uploads/uploads.routes.js";
import { registerWalletRoutes } from "../modules/wallet/wallet.routes.js";
import { registerClerkWebhookRoutes } from "../modules/webhooks/clerk.routes.js";
import { registerHealthRoutes } from "../shared/http/health.routes.js";

export const registerRoutes = async (app: FastifyInstance): Promise<void> => {
  await app.register(registerHealthRoutes, { prefix: "/api/v1" });
  await app.register(registerIdentityRoutes, { prefix: "/api/v1/identity" });
  await app.register(registerProfilesRoutes, { prefix: "/api/v1" });
  await app.register(registerClubsRoutes, { prefix: "/api/v1/clubs" });
  await app.register(registerEventsRoutes, { prefix: "/api/v1/events" });
  await app.register(registerLeaguesRoutes, { prefix: "/api/v1/leagues" });
  await app.register(registerTournamentsRoutes, { prefix: "/api/v1/tournaments" });
  await app.register(registerScoreboardRoutes, { prefix: "/api/v1/scoreboard" });
  await app.register(registerSupportRoutes, { prefix: "/api/v1/support" });
  await app.register(registerUploadsRoutes, { prefix: "/api/v1/uploads" });
  await app.register(registerAdminRoutes, { prefix: "/api/v1/admin" });
  await app.register(registerWalletRoutes, { prefix: "/api/v1/wallet" });
  await app.register(registerNotificationsRoutes, {
    prefix: "/api/v1/notifications"
  });
  await app.register(registerBillingRoutes, { prefix: "/api/v1/billing" });
  await app.register(registerClerkWebhookRoutes, { prefix: "/api/v1/webhooks" });
  await app.register(registerStripeWebhookRoutes, { prefix: "/api/v1/webhooks" });
};
