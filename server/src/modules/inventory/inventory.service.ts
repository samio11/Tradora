import { Prisma, Role, StockMovementType } from "@prisma/client";
import Decimal from "decimal.js";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { mulMoney, toFixedMoney } from "../../shared/helpers/decimal.helper.js";
import { createNotification } from "../../shared/helpers/notification.helper.js";

/**
 * Shared atomic stock mutation helper executed inside a Prisma transaction.
 * Prevents negative inventory unless organization.allowNegativeStock is enabled.
 */
export const applyStockDeltaTx = async (
  tx: Prisma.TransactionClient,
  params: {
    organizationId: string;
    allowNegativeStock: boolean;
    productId: string;
    warehouseId: string;
    targetWarehouseId?: string;
    delta: number; // positive adds stock, negative deducts stock
    type: StockMovementType;
    userId: string;
    referenceType?: string;
    referenceId?: string;
    reason?: string;
  }
) => {
  const [product, warehouse] = await Promise.all([
    tx.product.findFirst({
      where: { id: params.productId, organizationId: params.organizationId, deletedAt: null },
    }),
    tx.warehouse.findFirst({
      where: { id: params.warehouseId, organizationId: params.organizationId, deletedAt: null },
    }),
  ]);

  if (!product) throw new AppError(404, "Product not found in organization");
  if (!warehouse) throw new AppError(404, "Warehouse not found in organization");

  const existingInv = await tx.inventory.findUnique({
    where: {
      organizationId_productId_warehouseId: {
        organizationId: params.organizationId,
        productId: params.productId,
        warehouseId: params.warehouseId,
      },
    },
  });

  const previousQuantity = existingInv?.quantity ?? 0;
  const newQuantity = previousQuantity + params.delta;

  if (!params.allowNegativeStock && newQuantity < 0) {
    throw new AppError(
      400,
      `Insufficient stock for "${product.name}" in "${warehouse.name}". Available: ${previousQuantity}, Requested change: ${params.delta}`
    );
  }

  const inventory = await tx.inventory.upsert({
    where: {
      organizationId_productId_warehouseId: {
        organizationId: params.organizationId,
        productId: params.productId,
        warehouseId: params.warehouseId,
      },
    },
    create: {
      organizationId: params.organizationId,
      productId: params.productId,
      warehouseId: params.warehouseId,
      quantity: newQuantity,
    },
    update: {
      quantity: newQuantity,
    },
  });

  const movement = await tx.stockMovement.create({
    data: {
      organizationId: params.organizationId,
      productId: params.productId,
      warehouseId: params.warehouseId,
      targetWarehouseId: params.targetWarehouseId ?? null,
      type: params.type,
      quantity: Math.abs(params.delta),
      previousQuantity,
      newQuantity,
      referenceType: params.referenceType ?? "MANUAL",
      referenceId: params.referenceId ?? null,
      reason: params.reason ?? null,
      createdById: params.userId,
    },
  });

  if (newQuantity <= product.minStockLevel && params.delta < 0) {
    await createNotification({
      organizationId: params.organizationId,
      type: "LOW_STOCK",
      title: `Low Stock Alert: ${product.name}`,
      message: `${product.name} (${product.sku}) in ${warehouse.name} has ${newQuantity} ${product.unit} remaining (min: ${product.minStockLevel}).`,
      metadata: {
        productId: product.id,
        warehouseId: warehouse.id,
        quantity: newQuantity,
        minStockLevel: product.minStockLevel,
      },
      tx,
    });
  }

  return { inventory, movement, product, warehouse };
};

const listInventory = async (
  organizationId: string,
  query: Record<string, unknown>,
  userId?: string,
  role?: Role
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["updatedAt", "createdAt", "quantity"]
  );

  const where: Prisma.InventoryWhereInput = {
    organizationId,
    product: { deletedAt: null },
    warehouse: {
      deletedAt: null,
      ...(role === "STAFF" ? { assignedToId: userId } : {}),
    },
    ...(typeof query.warehouseId === "string" && query.warehouseId
      ? { warehouseId: query.warehouseId }
      : {}),
    ...(typeof query.productId === "string" && query.productId
      ? { productId: query.productId }
      : {}),
    ...(search
      ? {
          OR: [
            { product: { name: { contains: search, mode: "insensitive" } } },
            { product: { sku: { contains: search, mode: "insensitive" } } },
            { warehouse: { name: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [records, total] = await Promise.all([
    prisma.inventory.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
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
            category: { select: { id: true, name: true } },
          },
        },
        warehouse: {
          select: { id: true, name: true, code: true, city: true, country: true },
        },
      },
    }),
    prisma.inventory.count({ where }),
  ]);

  const enriched = records.map((rec) => ({
    ...rec,
    availableQuantity: rec.quantity - rec.reservedQuantity,
    isLowStock: rec.quantity <= rec.product.minStockLevel,
    stockValue: toFixedMoney(mulMoney(rec.quantity, rec.product.costPrice)),
  }));

  const filtered = query.lowStock === "true" ? enriched.filter((r) => r.isLowStock) : enriched;
  const items =
    role === "STAFF"
      ? filtered.map(({ stockValue, product, ...record }) => {
          const { costPrice, ...visibleProduct } = product;
          return { ...record, product: visibleProduct };
        })
      : filtered;
  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const adjustStock = async (params: {
  organizationId: string;
  allowNegativeStock: boolean;
  userId: string;
  productId: string;
  warehouseId: string;
  type: "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT";
  quantity: number;
  reason?: string;
}) => {
  let delta = params.quantity;
  if (params.type === "STOCK_IN") {
    delta = Math.abs(params.quantity);
  } else if (params.type === "STOCK_OUT") {
    delta = -Math.abs(params.quantity);
  }

  const result = await prisma.$transaction(async (tx) => {
    const applied = await applyStockDeltaTx(tx, {
      organizationId: params.organizationId,
      allowNegativeStock: params.allowNegativeStock,
      productId: params.productId,
      warehouseId: params.warehouseId,
      delta,
      type: params.type,
      userId: params.userId,
      referenceType: "MANUAL",
      reason: params.reason,
    });

    await logActivity({
      organizationId: params.organizationId,
      userId: params.userId,
      action: `INVENTORY_${params.type}`,
      entityType: "Inventory",
      entityId: applied.inventory.id,
      metadata: {
        productId: params.productId,
        warehouseId: params.warehouseId,
        delta,
        newQuantity: applied.inventory.quantity,
      },
      tx,
    });

    return applied;
  });

  await invalidateOrgCache(params.organizationId, ["analytics", "inventory"]);
  return result;
};

const transferStock = async (params: {
  organizationId: string;
  allowNegativeStock: boolean;
  userId: string;
  productId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  reason?: string;
}) => {
  const result = await prisma.$transaction(async (tx) => {
    const outResult = await applyStockDeltaTx(tx, {
      organizationId: params.organizationId,
      allowNegativeStock: params.allowNegativeStock,
      productId: params.productId,
      warehouseId: params.fromWarehouseId,
      targetWarehouseId: params.toWarehouseId,
      delta: -Math.abs(params.quantity),
      type: "TRANSFER_OUT",
      userId: params.userId,
      referenceType: "TRANSFER",
      reason: params.reason ?? "Warehouse stock transfer",
    });

    const inResult = await applyStockDeltaTx(tx, {
      organizationId: params.organizationId,
      allowNegativeStock: true,
      productId: params.productId,
      warehouseId: params.toWarehouseId,
      targetWarehouseId: params.fromWarehouseId,
      delta: Math.abs(params.quantity),
      type: "TRANSFER_IN",
      userId: params.userId,
      referenceType: "TRANSFER",
      referenceId: outResult.movement.id,
      reason: params.reason ?? "Warehouse stock transfer",
    });

    await logActivity({
      organizationId: params.organizationId,
      userId: params.userId,
      action: "INVENTORY_TRANSFERRED",
      entityType: "Inventory",
      entityId: outResult.inventory.id,
      metadata: {
        productId: params.productId,
        fromWarehouseId: params.fromWarehouseId,
        toWarehouseId: params.toWarehouseId,
        quantity: params.quantity,
      },
      tx,
    });

    return { source: outResult.inventory, destination: inResult.inventory };
  });

  await invalidateOrgCache(params.organizationId, ["analytics", "inventory"]);
  return result;
};

const listMovements = async (
  organizationId: string,
  query: Record<string, unknown>,
  userId?: string,
  role?: Role
) => {
  const { page, limit, skip } = parsePagination(query, ["createdAt"]);

  const where: Prisma.StockMovementWhereInput = {
    organizationId,
    ...(role === "STAFF"
      ? {
          OR: [
            { warehouse: { assignedToId: userId } },
            { targetWarehouse: { assignedToId: userId } },
          ],
        }
      : {}),
    ...(typeof query.productId === "string" && query.productId
      ? { productId: query.productId }
      : {}),
    ...(typeof query.warehouseId === "string" && query.warehouseId
      ? { warehouseId: query.warehouseId }
      : {}),
    ...(typeof query.type === "string" && query.type
      ? { type: query.type as StockMovementType }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.stockMovement.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        targetWarehouse: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const getLowStockAlerts = async (organizationId: string, userId?: string, role?: Role) => {
  const products = await prisma.product.findMany({
    where: { organizationId, deletedAt: null, status: "ACTIVE" },
    include: {
      category: { select: { id: true, name: true } },
      inventories: {
        where: {
          warehouse: {
            deletedAt: null,
            ...(role === "STAFF" ? { assignedToId: userId } : {}),
          },
        },
        include: {
          warehouse: { select: { id: true, name: true, code: true } },
        },
      },
    },
  });

  const alerts = products
    .map((p) => {
      const totalStock = p.inventories.reduce((acc, i) => acc + i.quantity, 0);
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        unit: p.unit,
        category: p.category?.name ?? null,
        totalStock,
        minStockLevel: p.minStockLevel,
        shortfall: Math.max(0, p.minStockLevel - totalStock),
        warehouses: p.inventories.map((i) => ({
          warehouseId: i.warehouseId,
          warehouseName: i.warehouse.name,
          quantity: i.quantity,
        })),
      };
    })
    .filter((item) => item.totalStock <= item.minStockLevel);
  return role === "STAFF"
    ? alerts.map(({ shortfall, warehouses, ...alert }) => alert)
    : alerts;
};

const getInventoryValuation = async (organizationId: string) => {
  const inventories = await prisma.inventory.findMany({
    where: {
      organizationId,
      product: { deletedAt: null },
      warehouse: { deletedAt: null },
    },
    include: {
      product: { select: { costPrice: true, sellingPrice: true } },
      warehouse: { select: { id: true, name: true, code: true } },
    },
  });

  let totalCostValue = new Decimal(0);
  let totalRetailValue = new Decimal(0);
  let totalUnits = 0;

  const byWarehouseMap = new Map<
    string,
    { warehouseId: string; warehouseName: string; units: number; costValue: Decimal; retailValue: Decimal }
  >();

  for (const inv of inventories) {
    const lineCost = mulMoney(inv.quantity, inv.product.costPrice);
    const lineRetail = mulMoney(inv.quantity, inv.product.sellingPrice);
    totalCostValue = totalCostValue.plus(lineCost);
    totalRetailValue = totalRetailValue.plus(lineRetail);
    totalUnits += inv.quantity;

    const existing = byWarehouseMap.get(inv.warehouseId) ?? {
      warehouseId: inv.warehouseId,
      warehouseName: inv.warehouse.name,
      units: 0,
      costValue: new Decimal(0),
      retailValue: new Decimal(0),
    };
    existing.units += inv.quantity;
    existing.costValue = existing.costValue.plus(lineCost);
    existing.retailValue = existing.retailValue.plus(lineRetail);
    byWarehouseMap.set(inv.warehouseId, existing);
  }

  return {
    totalUnits,
    totalCostValue: toFixedMoney(totalCostValue),
    totalRetailValue: toFixedMoney(totalRetailValue),
    potentialMargin: toFixedMoney(totalRetailValue.minus(totalCostValue)),
    byWarehouse: Array.from(byWarehouseMap.values()).map((w) => ({
      warehouseId: w.warehouseId,
      warehouseName: w.warehouseName,
      units: w.units,
      costValue: toFixedMoney(w.costValue),
      retailValue: toFixedMoney(w.retailValue),
    })),
  };
};

export const inventoryService = {
  listInventory,
  adjustStock,
  transferStock,
  listMovements,
  getLowStockAlerts,
  getInventoryValuation,
};
