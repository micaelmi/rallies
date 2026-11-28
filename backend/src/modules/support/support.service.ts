import type { FastifyBaseLogger } from "fastify";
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
}
