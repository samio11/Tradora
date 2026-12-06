import { EntityStatus, Prisma, Role } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";

const createSupplier = async (
  organizationId: string,
  userId: string,
  role: Role,
  payload: Record<string, unknown>
) => {
  if (
    role === "MANAGER" &&
    ["paymentTerms", "registrationNumber", "notes"].some((key) => key in payload)
  ) {
    throw new AppError(403, "Managers cannot set supplier payment or confidential profile fields");
  }
  const supplier = await prisma.supplier.create({
    data: {
      ...(payload as Prisma.SupplierUncheckedCreateInput),
      email: payload.email === "" ? null : (payload.email as string | undefined),
      organizationId,
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "SUPPLIER_CREATED",
    entityType: "Supplier",
    entityId: supplier.id,
    metadata: { name: supplier.name, country: supplier.country },
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return supplier;
};

const listSuppliers = async (
  organizationId: string,
  query: Record<string, unknown>,
  userId?: string,
  role?: Role
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "updatedAt", "name", "country", "company"]
  );

  const where: Prisma.SupplierWhereInput = {
    organizationId,
    deletedAt: null,
    ...(role === "STAFF"
      ? { purchaseOrders: { some: { organizationId, assignedToId: userId, deletedAt: null } } }
      : {}),
    ...(typeof query.country === "string" && query.country
      ? { country: { contains: query.country, mode: "insensitive" } }
      : {}),
    ...(typeof query.status === "string" && query.status
      ? { status: query.status as EntityStatus }
      : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { company: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { contactPerson: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.supplier.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        ...(role === "STAFF"
          ? { _count: { select: { purchaseOrders: { where: { assignedToId: userId } } } } }
          : { _count: { select: { purchaseOrders: true } } }),
      },
    }),
    prisma.supplier.count({ where }),
  ]);

  const visibleItems =
    role === "STAFF" || role === "MANAGER"
      ? items.map(({ paymentTerms, registrationNumber, notes, ...supplier }) => supplier)
      : items;
  return { items: visibleItems, meta: buildPaginationMeta(page, limit, total) };
};

const getSupplierById = async (
  organizationId: string,
  id: string,
  userId?: string,
  role?: Role
) => {
  const supplier = await prisma.supplier.findFirst({
    where: {
      id,
      organizationId,
      deletedAt: null,
      ...(role === "STAFF"
        ? { purchaseOrders: { some: { organizationId, assignedToId: userId, deletedAt: null } } }
        : {}),
    },
    include: {
      purchaseOrders: {
        where: {
          deletedAt: null,
          ...(role === "STAFF" ? { assignedToId: userId } : {}),
        },
        orderBy: { orderDate: "desc" },
        take: 20,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          currency: true,
          grandTotal: true,
          orderDate: true,
        },
      },
    },
  });

  if (!supplier) {
    throw new AppError(404, "Supplier not found");
  }
  if (role === "STAFF" || role === "MANAGER") {
    const {
      paymentTerms,
      registrationNumber,
      notes,
      ...visibleSupplier
    } = supplier;
    return {
      ...visibleSupplier,
      purchaseOrders:
        role === "STAFF"
          ? supplier.purchaseOrders.map(({ currency, grandTotal, ...order }) => order)
          : supplier.purchaseOrders,
    };
  }
  return supplier;
};

const updateSupplier = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: Record<string, unknown>,
  role: Role
) => {
  if (
    role === "MANAGER" &&
    ["paymentTerms", "registrationNumber", "notes"].some((key) => key in payload)
  ) {
    throw new AppError(403, "Managers cannot change supplier payment or confidential profile fields");
  }
  const existing = await prisma.supplier.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Supplier not found");

  const updated = await prisma.supplier.update({
    where: { id },
    data: {
      ...(payload as Prisma.SupplierUncheckedUpdateInput),
      ...(payload.email === "" ? { email: null } : {}),
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "SUPPLIER_UPDATED",
    entityType: "Supplier",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  if (role === "MANAGER") {
    const { paymentTerms, registrationNumber, notes, ...visibleSupplier } = updated;
    return visibleSupplier;
  }
  return updated;
};

const deleteSupplier = async (organizationId: string, userId: string, id: string) => {
  const existing = await prisma.supplier.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Supplier not found");

  const archived = await prisma.supplier.update({
    where: { id },
    data: { status: "ARCHIVED", deletedAt: new Date() },
  });

  await logActivity({
    organizationId,
    userId,
    action: "SUPPLIER_ARCHIVED",
    entityType: "Supplier",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return archived;
};

export const suppliersService = {
  createSupplier,
  listSuppliers,
  getSupplierById,
  updateSupplier,
  deleteSupplier,
};
