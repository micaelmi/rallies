export const SUPPORT_TICKET_TYPES = [
  "SUPPORT",
  "FEEDBACK",
  "SUGGESTION"
] as const;
export type SupportTicketType = (typeof SUPPORT_TICKET_TYPES)[number];

export const SUPPORT_TICKET_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "ANSWERED",
  "CLOSED",
  "CANCELLED"
] as const;
export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

export type CreateSupportTicketInput = {
  type: SupportTicketType;
  subject: string;
  message: string;
};

export type SupportTicketRecord = {
  id: string;
  createdById: string;
  type: SupportTicketType;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminNote: string | null;
  answeredById: string | null;
  answeredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type AdminSupportTicketRecord = SupportTicketRecord & {
  creatorEmail: string | null;
  creatorUsername: string | null;
};

export type AdminTicketFilters = {
  status?: SupportTicketStatus;
  type?: SupportTicketType;
};

export type PaginatedSupportTickets = {
  items: SupportTicketRecord[];
  page: number;
  limit: number;
  total: number;
};

export type PaginatedAdminSupportTickets = {
  items: AdminSupportTicketRecord[];
  page: number;
  limit: number;
  total: number;
};

export type SupportNotificationHook = (
  ticket: SupportTicketRecord
) => Promise<void> | void;

export interface SupportRepository {
  createTicket(
    userId: string,
    data: CreateSupportTicketInput
  ): Promise<SupportTicketRecord>;
  findTicketById(ticketId: string): Promise<SupportTicketRecord | null>;
  cancelTicket(ticketId: string): Promise<SupportTicketRecord | null>;
  getTicketsByUser(
    userId: string,
    page: number,
    limit: number
  ): Promise<PaginatedSupportTickets>;
  getAllTicketsForAdmin(
    filters: AdminTicketFilters,
    page: number,
    limit: number
  ): Promise<PaginatedAdminSupportTickets>;
  updateTicketStatus(
    ticketId: string,
    status: SupportTicketStatus,
    adminId: string,
    adminNote?: string
  ): Promise<AdminSupportTicketRecord | null>;
}
