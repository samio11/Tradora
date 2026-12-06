import { Prisma } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { logger } from "../../app/config/logger.js";

export const logActivity = async (params: {
  organizationId: string;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  tx?: Prisma.TransactionClient;
}): Promise<void> => {
  try {
    const db = params.tx ?? prisma;
    await db.activityLog.create({
      data: {
        organizationId: params.organizationId,
        userId: params.userId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        metadata: params.metadata ?? undefined,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    logger.warn({ err, action: params.action }, "Failed to record activity log");
  }
};
