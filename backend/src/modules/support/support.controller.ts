import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { SupportService } from "./support.service.js";
import type { CreateSupportTicketInput } from "./support.types.js";

type SubmitTicketRequest = FastifyRequest<{
  Body: CreateSupportTicketInput;
}>;

type ListMyTicketsRequest = FastifyRequest<{
  Querystring: { page: number; limit: number };
}>;

type TicketIdRequest = FastifyRequest<{
  Params: { id: string };
}>;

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

export class SupportController {
  public constructor(private readonly supportService: SupportService) {}

  public submitTicket = async (
    request: SubmitTicketRequest,
    reply: FastifyReply
  ) => {
    const ticket = await this.supportService.submitTicket(
      getAuthenticatedUserId(request),
      request.body
    );

    return reply.status(201).send(ticket);
  };

  public listMyTickets = async (
    request: ListMyTicketsRequest,
    reply: FastifyReply
  ) => {
    const tickets = await this.supportService.listMyTickets(
      getAuthenticatedUserId(request),
      request.query.page,
      request.query.limit
    );

    return reply.status(200).send(tickets);
  };

  public cancelTicket = async (
    request: TicketIdRequest,
    reply: FastifyReply
  ) => {
    const ticket = await this.supportService.cancelMyTicket(
      request.params.id,
      getAuthenticatedUserId(request)
    );

    return reply.status(200).send(ticket);
  };
}
