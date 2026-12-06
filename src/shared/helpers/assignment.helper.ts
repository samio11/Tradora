import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";

export const assertOrganizationAssignee = async (
  organizationId: string,
  assigneeId?: string | null
) => {
  if (!assigneeId) return null;
  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId: assigneeId,
      },
    },
    select: { id: true },
  });
  if (!membership) {
    throw new AppError(400, "Assignee must be an active member of this organization");
  }
  return assigneeId;
};
