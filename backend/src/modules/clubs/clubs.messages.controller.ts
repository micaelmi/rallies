import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { ClubMessagesService } from "./clubs.messages.service.js";
import type {
  CreateMessage,
  ListMessagesQuery
} from "./clubs.messages.types.js";

type Params = { clubId: string };

function viewer(request: FastifyRequest) {
  if (!request.authUser)
    throw new AppError({
      code: "AUTHENTICATION_REQUIRED",
      messageKey: "errors.auth.authentication_required",
      statusCode: 401
    });
  return request.authUser;
}

export class ClubMessagesController {
  constructor(private readonly service: ClubMessagesService) {}

  list = async (
    request: FastifyRequest<{ Params: Params; Querystring: ListMessagesQuery }>,
    reply: FastifyReply
  ) => {
    reply.header("Cache-Control", "private, no-store");
    return this.service.list(
      request.params.clubId,
      viewer(request),
      request.query
    );
  };

  send = async (
    request: FastifyRequest<{ Params: Params; Body: CreateMessage }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.send(
        request.params.clubId,
        viewer(request),
        request.body
      );
      return reply.code(201).send(result);
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 429) {
        const details = error.details as { retryAfter: number };
        reply.header("Retry-After", details.retryAfter);
      }
      throw error;
    }
  };

  remove = async (
    request: FastifyRequest<{ Params: Params & { messageId: string } }>,
    reply: FastifyReply
  ) => {
    await this.service.remove(
      request.params.clubId,
      request.params.messageId,
      viewer(request)
    );
    return reply.code(204).send();
  };
}
