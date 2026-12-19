import type { FastifyInstance } from "fastify";
import { PrismaWalletRepository } from "../wallet/wallet.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { EventsController } from "./events.controller.js";
import { PrismaEventsRepository } from "./events.repository.js";
import {
  archiveEventRouteSchema,
  boostEventRouteSchema,
  createEventDraftRouteSchema,
  deleteEventRouteSchema,
  getEventByIdRouteSchema,
  listEventTagsRouteSchema,
  listOwnedEventsRouteSchema,
  marketplaceEventsRouteSchema,
  publishEventRouteSchema,
  searchEventsRouteSchema,
  updateEventRouteSchema
} from "./events.schemas.js";
import { EventsService } from "./events.service.js";

import type {
  MarketplaceEventsQuery,
  SearchEventsQuery
} from "./events.types.js";

export const registerEventsRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const eventsRepository = new PrismaEventsRepository(app.prisma);
  const walletRepository = new PrismaWalletRepository(app.prisma);
  const walletService = new WalletService(walletRepository);
  const eventsService = new EventsService(eventsRepository, walletService);
  const eventsController = new EventsController(eventsService);

  app.get<{ Querystring: SearchEventsQuery }>(
    "/",
    {
      preHandler: app.optionalAuth,
      schema: searchEventsRouteSchema
    },
    eventsController.searchEvents
  );

  app.get(
    "/tags",
    {
      schema: listEventTagsRouteSchema
    },
    eventsController.listTags
  );

  app.get<{ Querystring: MarketplaceEventsQuery }>(
    "/marketplace",
    {
      preHandler: app.optionalAuth,
      schema: marketplaceEventsRouteSchema
    },
    eventsController.getMarketplace
  );

  app.get(
    "/mine",
    {
      preHandler: app.requireAuth,
      schema: listOwnedEventsRouteSchema
    },
    eventsController.listOwnedEvents
  );

  app.get<{ Params: { id: string } }>(
    "/:id",
    {
      preHandler: app.optionalAuth,
      schema: getEventByIdRouteSchema
    },
    eventsController.getEventById
  );

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.post(
      "/",
      {
        schema: createEventDraftRouteSchema
      },
      eventsController.createDraft
    );

    protectedApp.patch(
      "/:id",
      {
        schema: updateEventRouteSchema
      },
      eventsController.updateEvent
    );

    protectedApp.post(
      "/:id/archive",
      {
        schema: archiveEventRouteSchema
      },
      eventsController.archiveEvent
    );

    protectedApp.delete(
      "/:id",
      {
        schema: deleteEventRouteSchema
      },
      eventsController.deleteDraft
    );

    protectedApp.post(
      "/:id/publish",
      {
        schema: publishEventRouteSchema
      },
      eventsController.publishEvent
    );

    protectedApp.post(
      "/:id/boost",
      {
        schema: boostEventRouteSchema
      },
      eventsController.boostEvent
    );
  });
};
