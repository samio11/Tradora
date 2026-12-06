import { Currency, PaymentMethod, Prisma, PurchaseOrderStatus, Role } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { calculateOrderTotals, mulMoney, toPrismaDecimal } from "../../shared/helpers/decimal.helper.js";
import { createNotification } from "../../shared/helpers/notification.helper.js";
import { generateOrderNumber } from "../../shared/helpers/sanitize.helper.js";
import { assertOrganizationAssignee } from "../../shared/helpers/assignment.helper.js";
import { ROLE_PERMISSIONS } from "../../shared/constants/rbac.js";
import { applyStockDeltaTx } from "../inventory/inventory.service.js";

const createPurchaseOrder = async (
  organizationId: string,
  userId: string,
  currency: Currency,
  defaultTaxRate: string,
  payload: {
    supplierId: string;
    warehouseId: string;
    status?: "DRAFT" | "PENDING";
    taxRate?: number;
    shippingCost?: number;
    expectedDate?: string | null;
    notes?: string;
    assignedToId?: string | null;
    items: Array<{ productId: string; quantity: number; unitPrice: number }>;
  }
) => {
  const [supplier, warehouse, products] = await Promise.all([
    prisma.supplier.findFirst({
      where: { id: payload.supplierId, organizationId, deletedAt: null },
    }),
    prisma.warehouse.findFirst({
      where: { id: payload.warehouseId, organizationId, deletedAt: null },
    }),
    prisma.product.findMany({
      where: {
        id: { in: payload.items.map((i) => i.productId) },
        organizationId,
        deletedAt: null,
      },
    }),
  ]);

  if (!supplier) throw new AppError(404, "Supplier not found in organization");
  if (!warehouse) throw new AppError(404, "Warehouse not found in organization");
  if (products.length !== new Set(payload.items.map((i) => i.productId)).size) {
    throw new AppError(404, "One or more products were not found in organization");
  }
  const assignedToId = await assertOrganizationAssignee(organizationId, payload.assignedToId);

  const totals = calculateOrderTotals({
    items: payload.items,
    taxRate: payload.taxRate ?? defaultTaxRate,
    shippingCost: payload.shippingCost ?? 0,
  });

  const orderNumber = generateOrderNumber("PO");

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.purchaseOrder.create({
      data: {
        organizationId,
        orderNumber,
        supplierId: payload.supplierId,
        warehouseId: payload.warehouseId,
        status: payload.status ?? "DRAFT",
        currency,
        subtotal: totals.subtotal,
        taxRate: totals.taxRate,
        taxAmount: totals.taxAmount,
        shippingCost: totals.shippingCost,
        grandTotal: totals.grandTotal,
        expectedDate: payload.expectedDate ? new Date(payload.expectedDate) : null,
        notes: payload.notes ?? null,
        createdById: userId,
        assignedToId,
        items: {
          create: payload.items.map((item, idx) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: toPrismaDecimal(item.unitPrice),
            totalPrice: totals.itemTotals[idx],
          })),
        },
      },
      include: {
        supplier: { select: { id: true, name: true, company: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        items: {
          include: {
            product: { select: { id: true, name: true, sku: true, unit: true } },
          },
        },
      },
    });

    await logActivity({
      organizationId,
      userId,
      action: "PURCHASE_ORDER_CREATED",
      entityType: "PurchaseOrder",
      entityId: created.id,
      metadata: { orderNumber: created.orderNumber, grandTotal: created.grandTotal.toString() },
      tx,
    });

    return created;
  });

  await invalidateOrgCache(organizationId, ["analytics"]);
  return order;
};

const listPurchaseOrders = async (
  organizationId: string,
  query: Record<string, unknown>,
  userId?: string,
  role?: Role
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "orderDate", "grandTotal", "status"]
  );

  const where: Prisma.PurchaseOrderWhereInput = {
    organizationId,
    deletedAt: null,
    ...(role === "STAFF" ? { assignedToId: userId } : {}),
    ...(typeof query.status === "string" && query.status
      ? { status: query.status as PurchaseOrderStatus }
      : {}),
    ...(typeof query.supplierId === "string" && query.supplierId
      ? { supplierId: query.supplierId }
      : {}),
    ...(typeof query.warehouseId === "string" && query.warehouseId
      ? { warehouseId: query.warehouseId }
      : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search, mode: "insensitive" } },
            { supplier: { name: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        supplier: { select: { id: true, name: true, company: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.purchaseOrder.count({ where }),
  ]);

  const visibleItems =
    role === "STAFF"
      ? items.map(({ subtotal, taxRate, taxAmount, shippingCost, grandTotal, ...item }) => item)
      : items;
  return { items: visibleItems, meta: buildPaginationMeta(page, limit, total) };
};

const getPurchaseOrderById = async (
  organizationId: string,
  id: string,
  userId?: string,
  role?: Role
) => {
  const order = await prisma.purchaseOrder.findFirst({
    where: {
      id,
      organizationId,
      deletedAt: null,
      ...(role === "STAFF" ? { assignedToId: userId } : {}),
    },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          state: true,
          zipCode: true,
          country: true,
          phone: true,
          email: true,
          logo: true,
          currency: true,
        },
      },
      supplier: true,
      warehouse: true,
      createdBy: { select: { id: true, name: true, email: true } },
      items: {
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true } },
        },
      },
      ...(role === "OWNER" || role === "ADMIN" ? { transactions: true } : {}),
    },
  });

  if (!order) throw new AppError(404, "Purchase order not found");
  if (role === "OWNER" || role === "ADMIN") return order;
  const {
    subtotal,
    taxRate,
    taxAmount,
    shippingCost,
    grandTotal,
    supplier,
    transactions,
    ...visibleOrder
  } = order;
  const visibleSupplier = {
    id: supplier.id,
    name: supplier.name,
    company: supplier.company,
    email: supplier.email,
    phone: supplier.phone,
    country: supplier.country,
    address: supplier.address,
    contactPerson: supplier.contactPerson,
  };
  if (role === "MANAGER") {
    return { ...visibleOrder, supplier: visibleSupplier };
  }
  return {
    ...visibleOrder,
    supplier: visibleSupplier,
    items: order.items.map(({ unitPrice, totalPrice, ...item }) => item),
  };
};

const updatePurchaseOrder = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: {
    status?: "DRAFT" | "PENDING" | "APPROVED" | "ORDERED" | "CANCELLED";
    expectedDate?: string | null;
    notes?: string | null;
    assignedToId?: string | null;
  },
  memberRole: Role
) => {
  if (memberRole === "STAFF") {
    throw new AppError(403, "STAFF may update assigned receiving quantities through the receive action only");
  }
  if (payload.status === "CANCELLED" && !ROLE_PERMISSIONS[memberRole].has("order:delete")) {
    throw new AppError(403, "Purchase order cancellation permission is required");
  }
  if (
    (payload.status === "APPROVED" || payload.status === "ORDERED") &&
    !ROLE_PERMISSIONS[memberRole].has("order:approve")
  ) {
    throw new AppError(403, "Purchase order approval permission is required");
  }
  const assignedToId =
    payload.assignedToId !== undefined
      ? await assertOrganizationAssignee(organizationId, payload.assignedToId)
      : undefined;
  const existing = await prisma.purchaseOrder.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Purchase order not found");

  if (existing.status === "RECEIVED" || existing.status === "PARTIALLY_RECEIVED") {
    if (payload.status === "CANCELLED") {
      throw new AppError(400, "Cannot cancel a purchase order that has already received stock");
    }
  }

  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: {
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.expectedDate !== undefined
        ? { expectedDate: payload.expectedDate ? new Date(payload.expectedDate) : null }
        : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
      ...(payload.assignedToId !== undefined ? { assignedToId } : {}),
    },
    include: {
      supplier: { select: { id: true, name: true } },
      warehouse: { select: { id: true, name: true } },
      items: { include: { product: { select: { id: true, name: true, sku: true } } } },
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "PURCHASE_ORDER_UPDATED",
    entityType: "PurchaseOrder",
    entityId: id,
    metadata: { status: updated.status },
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return updated;
};

const receivePurchaseOrder = async (params: {
  organizationId: string;
  userId: string;
  memberRole: Role;
  id: string;
  items: Array<{ itemId: string; quantityReceived: number }>;
  recordExpense?: boolean;
  paymentMethod?: PaymentMethod;
  notes?: string;
}) => {
  const order = await prisma.purchaseOrder.findFirst({
    where: {
      id: params.id,
      organizationId: params.organizationId,
      deletedAt: null,
      ...(params.memberRole === "STAFF" ? { assignedToId: params.userId } : {}),
    },
    include: { items: true },
  });

  if (!order) throw new AppError(404, "Purchase order not found");
  if (params.recordExpense && !ROLE_PERMISSIONS[params.memberRole].has("transaction:write")) {
    throw new AppError(403, "You cannot create a financial expense while receiving stock");
  }
  if (order.status === "CANCELLED" || order.status === "RECEIVED") {
    throw new AppError(400, `Cannot receive items for a ${order.status} purchase order`);
  }

  const itemMap = new Map(order.items.map((item) => [item.id, item]));
  for (const reqItem of params.items) {
    const poItem = itemMap.get(reqItem.itemId);
    if (!poItem) {
      throw new AppError(404, `Purchase order item ${reqItem.itemId} not found`);
    }
    const remaining = poItem.quantity - poItem.receivedQuantity;
    if (reqItem.quantityReceived > remaining) {
      throw new AppError(
        400,
        `Cannot receive ${reqItem.quantityReceived} units for item ${poItem.id}; only ${remaining} remaining`
      );
    }
  }

  const updatedOrder = await prisma.$transaction(async (tx) => {
    let receivedValueTotal = mulMoney(0, 0);

    for (const reqItem of params.items) {
      const poItem = itemMap.get(reqItem.itemId)!;

      await tx.purchaseOrderItem.update({
        where: { id: poItem.id },
        data: { receivedQuantity: { increment: reqItem.quantityReceived } },
      });

      await applyStockDeltaTx(tx, {
        organizationId: params.organizationId,
        allowNegativeStock: true,
        productId: poItem.productId,
        warehouseId: order.warehouseId,
        delta: reqItem.quantityReceived,
        type: "PURCHASE_RECEIVE",
        userId: params.userId,
        referenceType: "PURCHASE_ORDER",
        referenceId: order.id,
        reason: params.notes ?? `Received from PO ${order.orderNumber}`,
      });

      receivedValueTotal = receivedValueTotal.plus(
        mulMoney(reqItem.quantityReceived, poItem.unitPrice)
      );
    }

    const refreshedItems = await tx.purchaseOrderItem.findMany({
      where: { purchaseOrderId: order.id },
    });

    const allReceived = refreshedItems.every((i) => i.receivedQuantity >= i.quantity);
    const nextStatus: PurchaseOrderStatus = allReceived ? "RECEIVED" : "PARTIALLY_RECEIVED";

    const updated = await tx.purchaseOrder.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        ...(allReceived ? { receivedDate: new Date() } : {}),
      },
      include: {
        supplier: { select: { id: true, name: true } },
        warehouse: { select: { id: true, name: true } },
        items: { include: { product: { select: { id: true, name: true, sku: true } } } },
      },
    });

  if (params.recordExpense) {
      await tx.transaction.create({
        data: {
          organizationId: params.organizationId,
          type: "EXPENSE",
          category: "Procurement",
          amount: toPrismaDecimal(receivedValueTotal),
          currency: order.currency,
          paymentMethod: params.paymentMethod ?? "BANK_TRANSFER",
          status: "COMPLETED",
          purchaseOrderId: order.id,
          reference: order.orderNumber,
          description: `Stock received for Purchase Order ${order.orderNumber}`,
          createdById: params.userId,
        },
      });
    }

    await createNotification({
      organizationId: params.organizationId,
      type: "ORDER_UPDATE",
      title: `Purchase Order ${nextStatus === "RECEIVED" ? "Received" : "Partially Received"}`,
      message: `PO ${order.orderNumber} status updated to ${nextStatus}.`,
      metadata: { purchaseOrderId: order.id, orderNumber: order.orderNumber },
      tx,
    });

    await logActivity({
      organizationId: params.organizationId,
      userId: params.userId,
      action: "PURCHASE_ORDER_RECEIVED",
      entityType: "PurchaseOrder",
      entityId: order.id,
      metadata: { status: nextStatus, receivedCount: params.items.length },
      tx,
    });

    return updated;
  });

  await invalidateOrgCache(params.organizationId, ["analytics", "inventory"]);
  if (params.memberRole === "STAFF") {
    const {
      subtotal,
      taxRate,
      taxAmount,
      shippingCost,
      grandTotal,
      items,
      ...visibleOrder
    } = updatedOrder;
    return {
      ...visibleOrder,
      items: items.map(({ unitPrice, totalPrice, ...item }) => item),
    };
  }
  return updatedOrder;
};

const deletePurchaseOrder = async (organizationId: string, userId: string, id: string) => {
  const existing = await prisma.purchaseOrder.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Purchase order not found");
  if (existing.status !== "DRAFT" && existing.status !== "CANCELLED") {
    throw new AppError(400, "Only DRAFT or CANCELLED purchase orders can be deleted");
  }

  const archived = await prisma.purchaseOrder.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    organizationId,
    userId,
    action: "PURCHASE_ORDER_DELETED",
    entityType: "PurchaseOrder",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return archived;
};

export const purchaseOrdersService = {
  createPurchaseOrder,
  listPurchaseOrders,
  getPurchaseOrderById,
  updatePurchaseOrder,
  receivePurchaseOrder,
  deletePurchaseOrder,
};
