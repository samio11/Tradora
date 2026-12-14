import crypto from "crypto";
import { Role } from "@prisma/client";
import config from "../../app/config/index.js";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { uploadImageBuffer } from "../../integrations/cloudinary/cloudinary.service.js";
import { sendOrganizationInvitationEmail } from "../../integrations/email/email.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { createNotification } from "../../shared/helpers/notification.helper.js";

const getProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      image: true,
      phone: true,
      preferredLanguage: true,
      preferredTheme: true,
      activeOrganizationId: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!user) throw new AppError(404, "User not found");
  return user;
};

const updateProfile = async (
  userId: string,
  payload: {
    name?: string;
    phone?: string | null;
    preferredLanguage?: string;
    preferredTheme?: string;
  },
  file?: Express.Multer.File
) => {
  const updateData: Record<string, unknown> = { ...payload };

  if (file) {
    const uploaded = await uploadImageBuffer(file.buffer, `avatars/${userId}`, file.originalname);
    updateData.image = uploaded.url;
  }

  return prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      image: true,
      phone: true,
      preferredLanguage: true,
      preferredTheme: true,
      activeOrganizationId: true,
      updatedAt: true,
    },
  });
};

const listOrgMembers = async (organizationId: string, userId: string, role: Role) => {
  if (role === "STAFF") {
    return prisma.organizationMember.findMany({
      where: { organizationId, userId },
      select: {
        id: true,
        organizationId: true,
        userId: true,
        role: true,
        createdAt: true,
        user: { select: { id: true, name: true, image: true } },
      },
    });
  }

  if (role === "MANAGER") {
    return prisma.organizationMember.findMany({
      where: { organizationId, role: "STAFF" },
      select: {
        id: true,
        organizationId: true,
        userId: true,
        role: true,
        createdAt: true,
        user: { select: { id: true, name: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  return prisma.organizationMember.findMany({
    where: { organizationId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          phone: true,
          emailVerified: true,
        },
      },
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });
};

const inviteMember = async (params: {
  organizationId: string;
  organizationName: string;
  invitedById: string;
  inviterName: string;
  email: string;
  role: Role;
  actorRole: Role;
}) => {
  if (params.role === "OWNER") {
    throw new AppError(400, "Ownership can be transferred only through role management");
  }
  if (params.actorRole === "ADMIN" && params.role === "ADMIN") {
    throw new AppError(403, "ADMIN can invite only MANAGER or STAFF members");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: params.email },
  });

  if (existingUser) {
    const existingMember = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: params.organizationId,
          userId: existingUser.id,
        },
      },
    });
    if (existingMember) {
      throw new AppError(409, "User is already a member of this organization");
    }
  }

  const pendingInvite = await prisma.invitation.findFirst({
    where: {
      organizationId: params.organizationId,
      email: params.email,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
  });

  if (pendingInvite) {
    throw new AppError(409, "A pending invitation already exists for this email");
  }

  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invitation = await prisma.invitation.create({
    data: {
      organizationId: params.organizationId,
      email: params.email,
      role: params.role,
      token,
      invitedById: params.invitedById,
      expiresAt,
    },
  });

  const inviteUrl = `${config.FRONTEND_URL}/accept-invitation?token=${token}`;
  await sendOrganizationInvitationEmail({
    to: params.email,
    organizationName: params.organizationName,
    inviterName: params.inviterName,
    role: params.role,
    inviteUrl,
  });

  await logActivity({
    organizationId: params.organizationId,
    userId: params.invitedById,
    action: "MEMBER_INVITED",
    entityType: "Invitation",
    entityId: invitation.id,
    metadata: { email: params.email, role: params.role },
  });

  // Never expose the invitation secret token through the API.
  const { token: _inviteToken, ...safeInvitation } = invitation;
  return safeInvitation;
};

const listInvitations = async (organizationId: string) => {
  const invitations = await prisma.invitation.findMany({
    where: { organizationId },
    include: {
      invitedBy: {
        select: { id: true, name: true, email: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  // Strip the secret token so it is never leaked to clients.
  return invitations.map(({ token: _token, ...invitation }) => invitation);
};

const acceptInvitation = async (token: string, userId: string, userEmail: string) => {
  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: { organization: true },
  });

  if (!invitation || invitation.organization.deletedAt !== null) {
    throw new AppError(404, "Invitation not found");
  }
  if (invitation.status !== "PENDING") {
    throw new AppError(400, `Invitation is already ${invitation.status.toLowerCase()}`);
  }
  if (invitation.expiresAt < new Date()) {
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: "EXPIRED" },
    });
    throw new AppError(400, "Invitation has expired");
  }
  if (invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
    throw new AppError(403, "This invitation was issued to a different email address");
  }

  const membership = await prisma.$transaction(async (tx) => {
    const existing = await tx.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: invitation.organizationId,
          userId,
        },
      },
    });

    const member =
      existing ??
      (await tx.organizationMember.create({
        data: {
          organizationId: invitation.organizationId,
          userId,
          role: invitation.role,
        },
      }));

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { status: "ACCEPTED" },
    });

    await tx.user.update({
      where: { id: userId },
      data: { activeOrganizationId: invitation.organizationId },
    });

    await createNotification({
      organizationId: invitation.organizationId,
      type: "INVITATION",
      title: "New Team Member Joined",
      message: `${userEmail} accepted the invitation and joined as ${invitation.role}.`,
      tx,
    });

    await logActivity({
      organizationId: invitation.organizationId,
      userId,
      action: "INVITATION_ACCEPTED",
      entityType: "OrganizationMember",
      entityId: member.id,
      tx,
    });

    return member;
  });

  return {
    membership,
    organization: invitation.organization,
  };
};

const cancelInvitation = async (organizationId: string, invitationId: string) => {
  const existing = await prisma.invitation.findFirst({
    where: { id: invitationId, organizationId },
  });
  if (!existing) throw new AppError(404, "Invitation not found");

  return prisma.invitation.update({
    where: { id: invitationId },
    data: { status: "CANCELLED" },
  });
};

const updateMemberRole = async (
  organizationId: string,
  memberId: string,
  newRole: Role,
  actorUserId: string,
  actorRole: Role
) => {
  const member = await prisma.organizationMember.findFirst({
    where: { id: memberId, organizationId },
  });
  if (!member) throw new AppError(404, "Organization member not found");

  if (actorRole === "ADMIN") {
    if (
      member.userId === actorUserId ||
      member.role === "OWNER" ||
      member.role === "ADMIN" ||
      newRole === "OWNER" ||
      newRole === "ADMIN"
    ) {
      throw new AppError(403, "ADMIN can manage only MANAGER and STAFF members");
    }
  }

  if (actorRole !== "OWNER" && member.userId === actorUserId) {
    throw new AppError(403, "Members cannot change their own organization role");
  }

  if (newRole === "OWNER" && actorRole !== "OWNER") {
    throw new AppError(403, "Only an OWNER can promote another member to OWNER");
  }
  if (member.role === "OWNER" && newRole !== "OWNER") {
    if (actorRole !== "OWNER") {
      throw new AppError(403, "Only an OWNER can change another OWNER's role");
    }
    const ownerCount = await prisma.organizationMember.count({
      where: { organizationId, role: "OWNER" },
    });
    if (ownerCount <= 1) {
      throw new AppError(400, "Organization must have at least one OWNER");
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (newRole === "OWNER") {
      if (member.userId === actorUserId) {
        throw new AppError(400, "The current OWNER already owns this organization");
      }
      await tx.organizationMember.updateMany({
        where: { organizationId, role: "OWNER" },
        data: { role: "ADMIN" },
      });
    }
    return tx.organizationMember.update({
      where: { id: memberId },
      data: { role: newRole },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });
  });

  await logActivity({
    organizationId,
    userId: actorUserId,
    action: "MEMBER_ROLE_UPDATED",
    entityType: "OrganizationMember",
    entityId: memberId,
    metadata: { previousRole: member.role, newRole },
  });

  return updated;
};

const removeMember = async (
  organizationId: string,
  memberId: string,
  actorUserId: string,
  actorRole: Role
) => {
  const member = await prisma.organizationMember.findFirst({
    where: { id: memberId, organizationId },
  });
  if (!member) throw new AppError(404, "Organization member not found");

  if (
    actorRole === "ADMIN" &&
    (member.role === "OWNER" || member.role === "ADMIN" || member.userId === actorUserId)
  ) {
    throw new AppError(403, "ADMIN can remove only MANAGER and STAFF members");
  }

  if (member.role === "OWNER") {
    if (actorRole !== "OWNER") {
      throw new AppError(403, "Only an OWNER can remove an OWNER");
    }
    const ownerCount = await prisma.organizationMember.count({
      where: { organizationId, role: "OWNER" },
    });
    if (ownerCount <= 1) {
      throw new AppError(400, "Cannot remove the last OWNER of an organization");
    }
  }

  await prisma.organizationMember.delete({ where: { id: memberId } });

  await logActivity({
    organizationId,
    userId: actorUserId,
    action: "MEMBER_REMOVED",
    entityType: "OrganizationMember",
    entityId: memberId,
    metadata: { removedUserId: member.userId },
  });
};

export const usersService = {
  getProfile,
  updateProfile,
  listOrgMembers,
  inviteMember,
  listInvitations,
  acceptInvitation,
  cancelInvitation,
  updateMemberRole,
  removeMember,
};
