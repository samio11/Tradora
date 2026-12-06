import { Prisma, Role } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { assertOrganizationAssignee } from "../../shared/helpers/assignment.helper.js";

const createWarehouse = async (
  organizationId: string,
  userId: string,
  payload: Record<string, unknown>
) => {
  const assignedToId = await assertOrganizationAssignee(
    organizationId,
    payload.assignedToId as string | null | undefined
  );
  const warehouse = await prisma.warehouse.create({
    data: {
      ...(payload as Prisma.WarehouseUncheckedCreateInput),
      organizationId,
      assignedToId,
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "WAREHOUSE_CREATED",
    entityType: "Warehouse",
    entityId: warehouse.id,
    metadata: { name: warehouse.name, code: warehouse.code },
  });
  await invalidateOrgCache(organizationId, ["analytics", "inventory"]);
  return warehouse;
};

const listWarehouses = async (
  organizationId: string,
  query: Record<string, unknown>,
  userId?: string,
  role?: Role
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "updatedAt", "name", "code", "country"]
  );

  const where: Prisma.WarehouseWhereInput = {
    organizationId,
    deletedAt: null,
    ...(role === "STAFF" ? { assignedToId: userId } : {}),
    ...(typeof query.isActive === "string"
      ? { isActive: query.isActive === "true" }
      : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { code: { contains: search, mode: "insensitive" } },
            { city: { contains: search, mode: "insensitive" } },
            { location: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [warehouses, total] = await Promise.all([
    prisma.warehouse.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        inventories: {
          select: { quantity: true, reservedQuantity: true },
        },
      },
    }),
    prisma.warehouse.count({ where }),
  ]);

  const items = warehouses.map((wh) => {
    const totalUnits = wh.inventories.reduce((sum, i) => sum + i.quantity, 0);
    const reservedUnits = wh.inventories.reduce((sum, i) => sum + i.reservedQuantity, 0);
    return {
      ...wh,
      totalUnits,
      availableUnits: totalUnits - reservedUnits,
      skuCount: wh.inventories.length,
    };
  });

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const getWarehouseById = async (
  organizationId: string,
  id: string,
  userId?: string,
  role?: Role
) => {
  const warehouse = await prisma.warehouse.findFirst({
    where: {
      id,
      organizationId,
      deletedAt: null,
      ...(role === "STAFF" ? { assignedToId: userId } : {}),
    },
    include: {
      inventories: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              unit: true,
              costPrice: true,
              sellingPrice: true,
              minStockLevel: true,
            },
          },
        },
      },
    },
  });

  if (!warehouse) throw new AppError(404, "Warehouse not found");
  if (role === "STAFF") {
    return {
      ...warehouse,
      inventories: warehouse.inventories.map(({ product, ...inventory }) => {
        const { costPrice, ...visibleProduct } = product;
        return { ...inventory, product: visibleProduct };
      }),
    };
  }
  return warehouse;
};

const updateWarehouse = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: Record<string, unknown>,
  _role?: Role
) => {
  const assignedToId =
    payload.assignedToId !== undefined
      ? await assertOrganizationAssignee(
          organizationId,
          payload.assignedToId as string | null
        )
      : undefined;
  const existing = await prisma.warehouse.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Warehouse not found");

  const updated = await prisma.warehouse.update({
    where: { id },
    data: {
      ...(payload as Prisma.WarehouseUncheckedUpdateInput),
      ...(payload.assignedToId !== undefined ? { assignedToId } : {}),
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "WAREHOUSE_UPDATED",
    entityType: "Warehouse",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics", "inventory"]);
  return updated;
};

const deleteWarehouse = async (organizationId: string, userId: string, id: string) => {
  const existing = await prisma.warehouse.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      inventories: { where: { quantity: { gt: 0 } } },
    },
  });
  if (!existing) throw new AppError(404, "Warehouse not found");

  if (existing.inventories.length > 0) {
    throw new AppError(
      400,
      "Cannot delete warehouse with positive inventory. Transfer stock out first."
    );
  }

  const deleted = await prisma.warehouse.update({
    where: { id },
    data: {
      isActive: false,
      deletedAt: new Date(),
      code: `${existing.code}-DEL-${Date.now()}`,
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "WAREHOUSE_DELETED",
    entityType: "Warehouse",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics", "inventory"]);
  return deleted;
};

export const warehousesService = {
  createWarehouse,
  listWarehouses,
  getWarehouseById,
  updateWarehouse,
  deleteWarehouse,
};
