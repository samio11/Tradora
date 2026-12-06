import { NotificationType, Prisma } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { logger } from "../../app/config/logger.js";

export const createNotification = async (params: {
  organizationId: string;
  userId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Prisma.InputJsonValue;
  tx?: Prisma.TransactionClient;
}): Promise<void> => {
  try {
    const db = params.tx ?? prisma;
    await db.notification.create({
      data: {
        organizationId: params.organizationId,
        userId: params.userId ?? null,
        type: params.type,
        title: params.title,
        message: params.message,
        metadata: params.metadata ?? undefined,
      },
    });
  } catch (err) {
    logger.warn({ err, title: params.title }, "Failed to create notification");
  }
};
