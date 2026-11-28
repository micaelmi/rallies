import type { ClubStatus, EventStatus, ProfileStatus } from "@prisma/client";
import type { z } from "zod";
import type {
  AdminLedgerAuditQuerySchema,
  AdminModerationSearchQuerySchema,
  AdminTicketsQuerySchema,
  ModerateEntitySchema,
  UpdateTicketStatusSchema
} from "./admin.schemas.js";

export const MODERATION_ENTITY_TYPES = ["CLUB", "EVENT", "PROFILE"] as const;
export type ModerationEntityType = (typeof MODERATION_ENTITY_TYPES)[number];

export const MODERATION_ACTIONS = ["ARCHIVE", "RESTORE"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export type UpdateTicketStatusInput = z.infer<typeof UpdateTicketStatusSchema>;
export type ModerateEntityInput = z.infer<typeof ModerateEntitySchema>;
export type AdminTicketsQuery = z.infer<typeof AdminTicketsQuerySchema>;
export type AdminModerationSearchQuery = z.infer<
  typeof AdminModerationSearchQuerySchema
>;
export type AdminLedgerAuditQuery = z.infer<typeof AdminLedgerAuditQuerySchema>;

export type AdminAuditInput = {
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string;
  metadata?: Record<string, unknown>;
};

export type AdminAuditLogRecord = {
  id: string;
  actorUserId: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
};

export type LedgerAuditRecord = {
  id: string;
  walletId: string;
  userId: string;
  userEmail: string | null;
  type: "CREDIT" | "DEBIT";
  amount: number;
  referenceType: string | null;
  referenceId: string | null;
  description: string | null;
  createdAt: Date;
};

export type AuditLogQueryResult = {
  ledgerEntries: LedgerAuditRecord[];
  auditLogs: AdminAuditLogRecord[];
  page: number;
  limit: number;
  totalLedgerEntries: number;
  totalAuditLogs: number;
};

export type ModerationOutcome = {
  entityType: ModerationEntityType;
  entityId: string;
  action: ModerationAction;
  newStatus: string;
  auditLogId: string;
};

export type ModeratableEntityItem = {
  entityType: "CLUB" | "EVENT";
  id: string;
  title: string;
  status: string;
  city: string | null;
  state: string | null;
  updatedAt: Date;
};

export type PaginatedModeratableEntities = {
  items: ModeratableEntityItem[];
  page: number;
  limit: number;
  total: number;
};

export interface AdminRepository {
  getAuditLogs(
    page: number,
    limit: number,
    userId?: string
  ): Promise<AuditLogQueryResult>;
  moderateClub(
    clubId: string,
    status: ClubStatus,
    audit: AdminAuditInput
  ): Promise<{ id: string; status: ClubStatus; auditLogId: string } | null>;
  moderateEvent(
    eventId: string,
    status: EventStatus,
    audit: AdminAuditInput
  ): Promise<{ id: string; status: EventStatus; auditLogId: string } | null>;
  moderateProfile(
    profileIdOrUserId: string,
    status: ProfileStatus,
    audit: AdminAuditInput
  ): Promise<{ id: string; status: ProfileStatus; auditLogId: string } | null>;
  recordAdminAuditLog(audit: AdminAuditInput): Promise<AdminAuditLogRecord>;
  searchModeratableEntities(
    entityType: "CLUB" | "EVENT",
    query: string | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedModeratableEntities>;
}
