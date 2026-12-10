import type { FastifyInstance } from "fastify";
import { NotificationsController } from "./notifications.controller.js";
import { PrismaNotificationsRepository } from "./notifications.repository.js";
import {
  deleteNotificationRouteSchema,
  getUnreadCountRouteSchema,
  listNotificationsRouteSchema,
  markAllNotificationsReadRouteSchema,
  markNotificationReadRouteSchema
} from "./notifications.schemas.js";
import { NotificationsService } from "./notifications.service.js";
import type {
  ListNotificationsQuery,
  NotificationIdParams
} from "./notifications.types.js";

export const createNotificationsServiceForApp = (
  app: FastifyInstance
): NotificationsService => {
  const repository = new PrismaNotificationsRepository(app.prisma);
  return new NotificationsService(repository);
};

export const registerNotificationsRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const service = createNotificationsServiceForApp(app);
  const controller = new NotificationsController(service);

  await app.register(async (protectedApp) => {
    protectedApp.addHook("preHandler", app.requireAuth);

    protectedApp.get<{ Querystring: ListNotificationsQuery }>(
      "/",
      {
        schema: listNotificationsRouteSchema
      },
      controller.list
    );

    protectedApp.get(
      "/unread-count",
      {
        schema: getUnreadCountRouteSchema
      },
      controller.getUnreadCount
    );

    protectedApp.patch<{ Params: NotificationIdParams }>(
      "/:id/read",
      {
        schema: markNotificationReadRouteSchema
      },
      controller.markAsRead
    );

    protectedApp.post(
      "/read-all",
      {
        schema: markAllNotificationsReadRouteSchema
      },
      controller.markAllAsRead
    );

    protectedApp.delete<{ Params: NotificationIdParams }>(
      "/:id",
      {
        schema: deleteNotificationRouteSchema
      },
      controller.deleteOne
    );
  });
};
