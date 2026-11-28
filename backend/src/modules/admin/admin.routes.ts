import type { FastifyInstance } from "fastify";
import { PrismaSupportRepository } from "../support/support.repository.js";
import { AdminController } from "./admin.controller.js";
import { PrismaAdminRepository } from "./admin.repository.js";
import {
  adminLedgerAuditRouteSchema,
  adminListTicketsRouteSchema,
  adminModerateEntityRouteSchema,
  adminSearchModerationEntitiesRouteSchema,
  adminUpdateTicketRouteSchema
} from "./admin.schemas.js";
import { AdminService } from "./admin.service.js";

export const registerAdminRoutes = async (
  app: FastifyInstance
): Promise<void> => {
  const adminRepository = new PrismaAdminRepository(app.prisma);
  const supportRepository = new PrismaSupportRepository(app.prisma);
  const adminService = new AdminService(
    adminRepository,
    supportRepository,
    app.log
  );
  const controller = new AdminController(adminService);

  // Enforce DB-verified PLATFORM_ADMIN RBAC on every route under /api/v1/admin
  app.addHook("preHandler", app.requirePlatformAdmin);

  app.get(
    "/tickets",
    { schema: adminListTicketsRouteSchema },
    controller.listTickets
  );

  app.put(
    "/tickets/:id",
    { schema: adminUpdateTicketRouteSchema },
    controller.updateTicketStatus
  );

  app.post(
    "/moderate",
    { schema: adminModerateEntityRouteSchema },
    controller.moderateEntity
  );

  app.get(
    "/moderation/entities",
    { schema: adminSearchModerationEntitiesRouteSchema },
    controller.searchModerationEntities
  );

  app.get(
    "/ledger-audit",
    { schema: adminLedgerAuditRouteSchema },
    controller.getLedgerAndAuditLogs
  );
};
