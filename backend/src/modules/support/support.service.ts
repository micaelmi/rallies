import type { FastifyBaseLogger } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  CreateSupportTicketInput,
  PaginatedSupportTickets,
  SupportNotificationHook,
  SupportRepository,
  SupportTicketRecord
} from "./support.types.js";

export class SupportService {
  public constructor(
    private readonly supportRepository: SupportRepository,
    private readonly logger?: FastifyBaseLogger,
    private readonly notificationHook?: SupportNotificationHook
  ) {}

  public async submitTicket(
    userId: string,
    input: CreateSupportTicketInput
  ): Promise<SupportTicketRecord> {
    const ticket = await this.supportRepository.createTicket(userId, input);

    try {
      await this.notificationHook?.(ticket);
    } catch (error) {
      this.logger?.warn(
        { err: error, ticketId: ticket.id },
        "support_ticket_notification_failed"
      );
    }

    return ticket;
  }

  public async listMyTickets(
    userId: string,
    page: number,
    limit: number
  ): Promise<PaginatedSupportTickets> {
    return this.supportRepository.getTicketsByUser(userId, page, limit);
  }

  public async cancelMyTicket(
    ticketId: string,
    userId: string
  ): Promise<SupportTicketRecord> {
    const ticket = await this.supportRepository.findTicketById(ticketId);

    if (!ticket) {
      throw new AppError({
        code: "SUPPORT_TICKET_NOT_FOUND",
        messageKey: "errors.support.ticket_not_found",
        statusCode: 404,
        details: { ticketId }
      });
    }

    if (ticket.createdById !== userId) {
      throw new AppError({
        code: "UNAUTHORIZED_SUPPORT_ACTION",
        messageKey: "errors.support.unauthorized_action",
        statusCode: 403,
        details: { ticketId, userId }
      });
    }

    if (ticket.status === "CANCELLED") {
      return ticket;
    }

    const updated = await this.supportRepository.cancelTicket(ticketId);
    if (!updated) {
      throw new AppError({
        code: "SUPPORT_TICKET_NOT_FOUND",
        messageKey: "errors.support.ticket_not_found",
        statusCode: 404,
        details: { ticketId }
      });
    }

    return updated;
  }
}
