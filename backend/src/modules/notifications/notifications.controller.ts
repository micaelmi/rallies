import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { NotificationsService } from "./notifications.service.js";
import type {
  ListNotificationsQuery,
  NotificationIdParams
} from "./notifications.types.js";

const getAuthenticatedUserId = (request: FastifyRequest): string => {
  const userId = request.authUser?.userId;

  if (!userId) {
    throw new AppError({
      code: "AUTHENTICATION_REQUIRED",
      messageKey: "errors.auth.authentication_required",
      statusCode: 401
    });
  }

  return userId;
};

export class NotificationsController {
  public constructor(
    private readonly notificationsService: NotificationsService
  ) {}

  public list = async (
    request: FastifyRequest<{ Querystring: ListNotificationsQuery }>,
    reply: FastifyReply
  ) => {
    const userId = getAuthenticatedUserId(request);
    const result = await this.notificationsService.listNotifications(userId, {
      unreadOnly: request.query.unreadOnly === "true",
      page: request.query.page,
      limit: request.query.limit
    });

    return reply.status(200).send(result);
  };

  public getUnreadCount = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const userId = getAuthenticatedUserId(request);
    const result = await this.notificationsService.getUnreadCount(userId);
    return reply.status(200).send(result);
  };

  public markAsRead = async (
    request: FastifyRequest<{ Params: NotificationIdParams }>,
    reply: FastifyReply
  ) => {
    const userId = getAuthenticatedUserId(request);
    const result = await this.notificationsService.markAsRead(
      userId,
      request.params.id
    );
    return reply.status(200).send(result);
  };

  public markAllAsRead = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const userId = getAuthenticatedUserId(request);
    const result = await this.notificationsService.markAllAsRead(userId);
    return reply.status(200).send(result);
  };

  public deleteOne = async (
    request: FastifyRequest<{ Params: NotificationIdParams }>,
    reply: FastifyReply
  ) => {
    const userId = getAuthenticatedUserId(request);
    const result = await this.notificationsService.deleteNotification(
      userId,
      request.params.id
    );
    return reply.status(200).send(result);
  };
}
