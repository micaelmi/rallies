import type { ClubStatus, EventStatus, ProfileStatus } from "@prisma/client";
import type { FastifyBaseLogger } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  AdminSupportTicketRecord,
  AdminTicketFilters,
  PaginatedAdminSupportTickets,
  SupportRepository
} from "../support/support.types.js";
import type {
  AdminRepository,
  AuditLogQueryResult,
  ModerateEntityInput,
  ModerationAction,
  ModerationOutcome,
  PaginatedModeratableEntities,
  UpdateTicketStatusInput
} from "./admin.types.js";

const CLUB_STATUS_BY_ACTION: Record<ModerationAction, ClubStatus> = {
  ARCHIVE: "ARCHIVED",
  RESTORE: "ACTIVE"
};

const EVENT_STATUS_BY_ACTION: Record<ModerationAction, EventStatus> = {
  ARCHIVE: "ARCHIVED",
  RESTORE: "PUBLISHED"
};

const PROFILE_STATUS_BY_ACTION: Record<ModerationAction, ProfileStatus> = {
  ARCHIVE: "PENDING",
  RESTORE: "ACTIVE"
};

export class AdminService {
  public constructor(
    private readonly adminRepository: AdminRepository,
    private readonly supportRepository: SupportRepository,
    private readonly logger?: FastifyBaseLogger
  ) {}

  public async listTickets(
    filters: AdminTicketFilters,
    page: number,
    limit: number
  ): Promise<PaginatedAdminSupportTickets> {
    return this.supportRepository.getAllTicketsForAdmin(filters, page, limit);
  }

  public async updateTicketStatus(
    ticketId: string,
    adminId: string,
    input: UpdateTicketStatusInput
  ): Promise<AdminSupportTicketRecord> {
    const updated = await this.supportRepository.updateTicketStatus(
      ticketId,
      input.status,
      adminId,
      input.adminNote
    );

    if (!updated) {
      throw new AppError({
        code: "SUPPORT_TICKET_NOT_FOUND",
        messageKey: "errors.support.ticket_not_found",
        statusCode: 404,
        details: { ticketId }
      });
    }

    await this.adminRepository.recordAdminAuditLog({
      actorUserId: adminId,
      action: `TICKET_${input.status}`,
      entityType: "SUPPORT_TICKET",
      entityId: ticketId,
      ...(input.adminNote ? { reason: input.adminNote } : {})
    });

    this.logger?.info(
      {
        actorUserId: adminId,
        action: `TICKET_${input.status}`,
        entityType: "SUPPORT_TICKET",
        entityId: ticketId
      },
      "admin_ticket_updated"
    );

    return updated;
  }

  public async moderateEntity(
    adminId: string,
    input: ModerateEntityInput
  ): Promise<ModerationOutcome> {
    const audit = {
      actorUserId: adminId,
      action: `${input.entityType}_${input.action}`,
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason
    };

    let outcome: { id: string; status: string; auditLogId: string } | null = null;

    if (input.entityType === "CLUB") {
      outcome = await this.adminRepository.moderateClub(
        input.entityId,
        CLUB_STATUS_BY_ACTION[input.action],
        audit
      );
    } else if (input.entityType === "EVENT") {
      outcome = await this.adminRepository.moderateEvent(
        input.entityId,
        EVENT_STATUS_BY_ACTION[input.action],
        audit
      );
    } else {
      outcome = await this.adminRepository.moderateProfile(
        input.entityId,
        PROFILE_STATUS_BY_ACTION[input.action],
        audit
      );
    }

    if (!outcome) {
      throw new AppError({
        code: "MODERATION_TARGET_NOT_FOUND",
        messageKey: "errors.admin.entity_not_found",
        statusCode: 404,
        details: { entityType: input.entityType, entityId: input.entityId }
      });
    }

    this.logger?.info(
      {
        actorUserId: adminId,
        action: audit.action,
        entityType: input.entityType,
        entityId: outcome.id,
        newStatus: outcome.status,
        auditLogId: outcome.auditLogId
      },
      "admin_entity_moderated"
    );

    return {
      entityType: input.entityType,
      entityId: outcome.id,
      action: input.action,
      newStatus: outcome.status,
      auditLogId: outcome.auditLogId
    };
  }

  public async searchModerationEntities(
    entityType: "CLUB" | "EVENT",
    query: string | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedModeratableEntities> {
    return this.adminRepository.searchModeratableEntities(
      entityType,
      query,
      page,
      limit
    );
  }

  public async getLedgerAndAuditLogs(
    page: number,
    limit: number,
    userId?: string
  ): Promise<AuditLogQueryResult> {
    return this.adminRepository.getAuditLogs(page, limit, userId);
  }
}
