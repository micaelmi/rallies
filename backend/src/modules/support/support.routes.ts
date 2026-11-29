import type { FastifyInstance } from "fastify";
import { SENSITIVE_RATE_LIMIT } from "../../plugins/rate-limit.js";
import { SupportController } from "./support.controller.js";
import { PrismaSupportRepository } from "./support.repository.js";
import {
  cancelSupportTicketRouteSchema,
  createSupportTicketRouteSchema,
  listMySupportTicketsRouteSchema
} from "./support.schemas.js";
import { SupportService } from "./support.service.js";
import type { SupportNotificationHook } from "./support.types.js";

export type SupportRoutesOptions = {
  notificationHook?: SupportNotificationHook;
};

export const registerSupportRoutes = async (
  app: FastifyInstance,
  opts: SupportRoutesOptions = {}
): Promise<void> => {
  const supportRepository = new PrismaSupportRepository(app.prisma);
  const notificationHook: SupportNotificationHook =
    opts.notificationHook ??
    ((ticket) => {
      app.log.info(
        {
          ticketId: ticket.id,
          type: ticket.type,
          createdById: ticket.createdById
        },
        "support_ticket_notification_queued"
      );
    });
  const supportService = new SupportService(
    supportRepository,
    app.log,
    notificationHook
  );
  const controller = new SupportController(supportService);

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.post(
      "/tickets",
      {
        schema: createSupportTicketRouteSchema,
        config: { rateLimit: SENSITIVE_RATE_LIMIT }
      },
      controller.submitTicket
    );

    protectedApp.get(
      "/tickets/my",
      {
        schema: listMySupportTicketsRouteSchema,
        config: { rateLimit: SENSITIVE_RATE_LIMIT }
      },
      controller.listMyTickets
    );

    protectedApp.delete(
      "/tickets/:id",
      {
        schema: cancelSupportTicketRouteSchema,
        config: { rateLimit: SENSITIVE_RATE_LIMIT }
      },
      controller.cancelTicket
    );
  });
};
