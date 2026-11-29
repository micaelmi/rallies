import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  AdminSupportTicketRecord,
  AdminTicketFilters,
  CreateSupportTicketInput,
  PaginatedAdminSupportTickets,
  PaginatedSupportTickets,
  SupportRepository,
  SupportTicketRecord,
  SupportTicketStatus
} from "./support.types.js";

const toSupportTicketRecord = (row: {
  id: string;
  createdById: string;
  type: SupportTicketRecord["type"];
  title: string;
  description: string;
  status: SupportTicketStatus;
  answer: string | null;
  answeredById: string | null;
  answeredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): SupportTicketRecord => ({
  id: row.id,
  createdById: row.createdById,
  type: row.type,
  subject: row.title,
  message: row.description,
  status: row.status,
  adminNote: row.answer,
  answeredById: row.answeredById,
  answeredAt: row.answeredAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt
});

const toAdminSupportTicketRecord = (row: {
  id: string;
  createdById: string;
  type: SupportTicketRecord["type"];
  title: string;
  description: string;
  status: SupportTicketStatus;
  answer: string | null;
  answeredById: string | null;
  answeredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: {
    email: string;
    profile: { username: string } | null;
  } | null;
}): AdminSupportTicketRecord => ({
  ...toSupportTicketRecord(row),
  creatorEmail: row.createdBy?.email ?? null,
  creatorUsername: row.createdBy?.profile?.username ?? null
});

export class PrismaSupportRepository implements SupportRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async createTicket(
    userId: string,
    data: CreateSupportTicketInput
  ): Promise<SupportTicketRecord> {
    const created = await this.prisma.supportTicket.create({
      data: {
        createdById: userId,
        type: data.type,
        title: data.subject,
        description: data.message
      }
    });

    return toSupportTicketRecord(created);
  }

  public async findTicketById(
    ticketId: string
  ): Promise<SupportTicketRecord | null> {
    const row = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId }
    });

    return row ? toSupportTicketRecord(row) : null;
  }

  public async cancelTicket(
    ticketId: string
  ): Promise<SupportTicketRecord | null> {
    const existing = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      select: { id: true }
    });

    if (!existing) {
      return null;
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { status: "CANCELLED" }
    });

    return toSupportTicketRecord(updated);
  }

  public async getTicketsByUser(
    userId: string,
    page: number,
    limit: number
  ): Promise<PaginatedSupportTickets> {
    const where: Prisma.SupportTicketWhereInput = {
      createdById: userId,
      status: { not: "CANCELLED" }
    };
    const skip = (page - 1) * limit;

    const [rows, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit
      }),
      this.prisma.supportTicket.count({ where })
    ]);

    return {
      items: rows.map(toSupportTicketRecord),
      page,
      limit,
      total
    };
  }

  public async getAllTicketsForAdmin(
    filters: AdminTicketFilters,
    page: number,
    limit: number
  ): Promise<PaginatedAdminSupportTickets> {
    const where: Prisma.SupportTicketWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.type ? { type: filters.type } : {})
    };
    const skip = (page - 1) * limit;

    const [rows, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          createdBy: {
            select: {
              email: true,
              profile: { select: { username: true } }
            }
          }
        }
      }),
      this.prisma.supportTicket.count({ where })
    ]);

    return {
      items: rows.map(toAdminSupportTicketRecord),
      page,
      limit,
      total
    };
  }

  public async updateTicketStatus(
    ticketId: string,
    status: SupportTicketStatus,
    adminId: string,
    adminNote?: string
  ): Promise<AdminSupportTicketRecord | null> {
    const existing = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      select: { id: true }
    });

    if (!existing) {
      return null;
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status,
        answeredById: adminId,
        ...(adminNote !== undefined ? { answer: adminNote } : {}),
        ...(status === "ANSWERED" ? { answeredAt: new Date() } : {})
      },
      include: {
        createdBy: {
          select: {
            email: true,
            profile: { select: { username: true } }
          }
        }
      }
    });

    return toAdminSupportTicketRecord(updated);
  }
}
