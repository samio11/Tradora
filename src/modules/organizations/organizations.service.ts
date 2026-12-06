import { Currency } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { uploadImageBuffer } from "../../integrations/cloudinary/cloudinary.service.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { MARKET_DEFAULTS } from "../../shared/constants/rbac.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { toPrismaDecimal } from "../../shared/helpers/decimal.helper.js";
import { slugify } from "../../shared/helpers/sanitize.helper.js";

const inferMarketDefaults = (countryInput: string) => {
  const normalized = countryInput.trim().toLowerCase();
  if (
    normalized === "us" ||
    normalized === "usa" ||
    normalized === "united states" ||
    normalized === "united states of america"
  ) {
    return MARKET_DEFAULTS.US;
  }
  return MARKET_DEFAULTS.BD;
};

export const createOrganization = async (
  userId: string,
  payload: {
    name: string;
    businessType: string;
    country?: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    phone?: string;
    email?: string;
    currency?: Currency;
    timezone?: string;
    defaultTaxRate?: number;
    allowNegativeStock?: boolean;
  }
) => {
  const defaults = inferMarketDefaults(payload.country ?? "Bangladesh");
  const baseSlug = slugify(payload.name) || "org";
  const slug = `${baseSlug}-${Date.now().toString(36)}`;

  const org = await prisma.$transaction(async (tx) => {
    const created = await tx.organization.create({
      data: {
        name: payload.name,
        slug,
        businessType: payload.businessType,
        country: payload.country ?? defaults.country,
        address: payload.address,
        city: payload.city,
        state: payload.state,
        zipCode: payload.zipCode,
        phone: payload.phone,
        email: payload.email || null,
        currency: payload.currency ?? defaults.currency,
        timezone: payload.timezone ?? defaults.timezone,
        defaultTaxRate: toPrismaDecimal(payload.defaultTaxRate ?? 0),
        allowNegativeStock: payload.allowNegativeStock ?? false,
      },
    });

    await tx.organizationMember.create({
      data: {
        organizationId: created.id,
        userId,
        role: "OWNER",
      },
    });

    await tx.user.update({
      where: { id: userId },
      data: { activeOrganizationId: created.id },
    });

    await logActivity({
      organizationId: created.id,
      userId,
      action: "ORGANIZATION_CREATED",
      entityType: "Organization",
      entityId: created.id,
      metadata: { name: created.name, country: created.country, currency: created.currency },
      tx,
    });

    return created;
  });

  return org;
};

export const listUserOrganizations = async (userId: string) => {
  const memberships = await prisma.organizationMember.findMany({
    where: {
      userId,
      organization: { deletedAt: null },
    },
    include: {
      organization: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return memberships.map((m) => ({
    role: m.role,
    joinedAt: m.createdAt,
    organization: m.organization,
  }));
};

export const getOrganizationById = async (organizationId: string, userId: string) => {
  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: { organizationId, userId },
    },
    include: {
      organization: true,
    },
  });

  if (!membership || membership.organization.deletedAt !== null) {
    throw new AppError(404, "Organization not found or access denied");
  }

  return {
    role: membership.role,
    organization: membership.organization,
  };
};

export const updateOrganization = async (
  organizationId: string,
  userId: string,
  payload: Record<string, unknown>
) => {
  const data: Record<string, unknown> = { ...payload };
  if (payload.defaultTaxRate !== undefined) {
    data.defaultTaxRate = toPrismaDecimal(payload.defaultTaxRate as number);
  }
  if (payload.email === "") {
    data.email = null;
  }

  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data,
  });

  await logActivity({
    organizationId,
    userId,
    action: "ORGANIZATION_UPDATED",
    entityType: "Organization",
    entityId: organizationId,
  });

  await invalidateOrgCache(organizationId);
  return updated;
};

export const uploadOrganizationLogo = async (
  organizationId: string,
  userId: string,
  file?: Express.Multer.File
) => {
  if (!file) {
    throw new AppError(400, "Logo image file is required");
  }

  const uploaded = await uploadImageBuffer(file.buffer, `orgs/${organizationId}`, file.originalname);

  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data: { logo: uploaded.url },
  });

  await logActivity({
    organizationId,
    userId,
    action: "ORGANIZATION_LOGO_UPDATED",
    entityType: "Organization",
    entityId: organizationId,
  });

  return updated;
};

export const switchActiveOrganization = async (organizationId: string, userId: string) => {
  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: { organizationId, userId },
    },
    include: {
      organization: true,
    },
  });

  if (!membership || membership.organization.deletedAt !== null) {
    throw new AppError(403, "You are not a member of this organization");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { activeOrganizationId: organizationId },
  });

  return {
    activeOrganizationId: organizationId,
    role: membership.role,
    organization: membership.organization,
  };
};

export const deleteOrganization = async (organizationId: string, userId: string) => {
  const existing = await prisma.organization.findFirst({
    where: { id: organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Organization not found");

  const deleted = await prisma.$transaction(async (tx) => {
    const archived = await tx.organization.update({
      where: { id: organizationId },
      data: {
        deletedAt: new Date(),
        slug: `${existing.slug}-deleted-${Date.now()}`,
      },
    });

    await tx.user.updateMany({
      where: { activeOrganizationId: organizationId },
      data: { activeOrganizationId: null },
    });

    await logActivity({
      organizationId,
      userId,
      action: "ORGANIZATION_ARCHIVED",
      entityType: "Organization",
      entityId: organizationId,
      tx,
    });

    return archived;
  });

  await invalidateOrgCache(organizationId);
  return deleted;
};

export const organizationsService = {
  createOrganization,
  listUserOrganizations,
  getOrganizationById,
  updateOrganization,
  uploadOrganizationLogo,
  switchActiveOrganization,
  deleteOrganization,
};
