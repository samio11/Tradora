import { EntityStatus, Prisma } from "@prisma/client";
import prisma from "../../app/config/prisma";
import { AppError } from "../../app/errors/AppError";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination";
import { invalidateOrgCache } from "../../integrations/redis/redis.service";
import { logActivity } from "../../shared/helpers/activity.helper";

const createSupplier = async (
  organizationId: string,
  userId: string,
  payload: Record<string, unknown>
) => {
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

const listSuppliers = async (organizationId: string, query: Record<string, unknown>) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "updatedAt", "name", "country", "company"]
  );

  const where: Prisma.SupplierWhereInput = {
    organizationId,
    deletedAt: null,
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
        _count: { select: { purchaseOrders: true } },
      },
    }),
    prisma.supplier.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const getSupplierById = async (organizationId: string, id: string) => {
  const supplier = await prisma.supplier.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      purchaseOrders: {
        where: { deletedAt: null },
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
  return supplier;
};

const updateSupplier = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: Record<string, unknown>
) => {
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
