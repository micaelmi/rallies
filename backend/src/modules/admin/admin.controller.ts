import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { AdminService } from "./admin.service.js";
import type {
  AdminLedgerAuditQuery,
  AdminModerationSearchQuery,
  AdminTicketsQuery,
  ModerateEntityInput,
  UpdateTicketStatusInput
} from "./admin.types.js";

type ListTicketsRequest = FastifyRequest<{
  Querystring: AdminTicketsQuery;
}>;

type UpdateTicketRequest = FastifyRequest<{
  Params: { id: string };
  Body: UpdateTicketStatusInput;
}>;

type ModerateRequest = FastifyRequest<{
  Body: ModerateEntityInput;
}>;

type SearchModerationRequest = FastifyRequest<{
  Querystring: AdminModerationSearchQuery;
}>;

type LedgerAuditRequest = FastifyRequest<{
  Querystring: AdminLedgerAuditQuery;
}>;

const getAdminActorId = (request: FastifyRequest): string => {
  const userId = request.authUser?.userId;
  if (!userId || request.authUser?.role !== "PLATFORM_ADMIN") {
    throw new AppError({
      code: "ADMIN_FORBIDDEN",
      messageKey: "errors.auth.admin_forbidden",
      statusCode: 403
    });
  }
  return userId;
};

export class AdminController {
  public constructor(private readonly adminService: AdminService) {}

  public listTickets = async (
    request: ListTicketsRequest,
    reply: FastifyReply
  ) => {
    getAdminActorId(request);
    const result = await this.adminService.listTickets(
      {
        ...(request.query.status ? { status: request.query.status } : {}),
        ...(request.query.type ? { type: request.query.type } : {})
      },
      request.query.page,
      request.query.limit
    );
    return reply.status(200).send(result);
  };

  public updateTicketStatus = async (
    request: UpdateTicketRequest,
    reply: FastifyReply
  ) => {
    const adminId = getAdminActorId(request);
    const updated = await this.adminService.updateTicketStatus(
      request.params.id,
      adminId,
      request.body
    );
    return reply.status(200).send(updated);
  };

  public moderateEntity = async (
    request: ModerateRequest,
    reply: FastifyReply
  ) => {
    const adminId = getAdminActorId(request);
    const outcome = await this.adminService.moderateEntity(
      adminId,
      request.body
    );
    return reply.status(200).send(outcome);
  };

  public searchModerationEntities = async (
    request: SearchModerationRequest,
    reply: FastifyReply
  ) => {
    getAdminActorId(request);
    const result = await this.adminService.searchModerationEntities(
      request.query.entityType,
      request.query.query,
      request.query.page,
      request.query.limit
    );
    return reply.status(200).send(result);
  };

  public getLedgerAndAuditLogs = async (
    request: LedgerAuditRequest,
    reply: FastifyReply
  ) => {
    getAdminActorId(request);
    const result = await this.adminService.getLedgerAndAuditLogs(
      request.query.page,
      request.query.limit,
      request.query.userId
    );
    return reply.status(200).send(result);
  };
}
