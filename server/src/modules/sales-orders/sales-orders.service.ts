import { Currency, PaymentMethod, PaymentStatus, Prisma, SalesOrderStatus } from "@prisma/client";
import prisma from "../../app/config/prisma";
import { AppError } from "../../app/errors/AppError";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination";
import { invalidateOrgCache } from "../../integrations/redis/redis.service";
import { logActivity } from "../../shared/helpers/activity.helper";
import {
  addMoney,
  calculateOrderTotals,
  toDecimal,
  toPrismaDecimal,
} from "../../shared/helpers/decimal.helper";
import { createNotification } from "../../shared/helpers/notification.helper";
import { generateOrderNumber } from "../../shared/helpers/sanitize.helper";
import { applyStockDeltaTx } from "../inventory/inventory.service";

const resolvePaymentStatus = (
  paid: Prisma.Decimal | string | number,
  grandTotal: Prisma.Decimal | string | number
): PaymentStatus => {
  const paidDec = toDecimal(paid);
  const totalDec = toDecimal(grandTotal);
  if (paidDec.lte(0)) return "UNPAID";
  if (paidDec.gte(totalDec)) return "PAID";
  return "PARTIAL";
};

const createSalesOrder = async (
  organizationId: string,
  userId: string,
  currency: Currency,
  defaultTaxRate: string,
  allowNegativeStock: boolean,
  payload: {
    customerId: string;
    warehouseId: string;
    status?: "DRAFT" | "CONFIRMED";
    discountAmount?: number;
    taxRate?: number;
    shippingCost?: number;
    paidAmount?: number;
    paymentMethod?: PaymentMethod;
    notes?: string;
    items: Array<{ productId: string; quantity: number; unitPrice: number }>;
  }
) => {
  const [customer, warehouse, products] = await Promise.all([
    prisma.customer.findFirst({
      where: { id: payload.customerId, organizationId, deletedAt: null },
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

  if (!customer) throw new AppError(404, "Customer not found in organization");
  if (!warehouse) throw new AppError(404, "Warehouse not found in organization");
  if (products.length !== new Set(payload.items.map((i) => i.productId)).size) {
    throw new AppError(404, "One or more products were not found in organization");
  }

  const totals = calculateOrderTotals({
    items: payload.items,
    discountAmount: payload.discountAmount ?? 0,
    taxRate: payload.taxRate ?? defaultTaxRate,
    shippingCost: payload.shippingCost ?? 0,
  });

  const paidAmount = toPrismaDecimal(payload.paidAmount ?? 0);
  const paymentStatus = resolvePaymentStatus(paidAmount, totals.grandTotal);
  const initialStatus: SalesOrderStatus = payload.status ?? "DRAFT";
  const shouldDeduct = initialStatus === "CONFIRMED";
  const orderNumber = generateOrderNumber("SO");

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.salesOrder.create({
      data: {
        organizationId,
        orderNumber,
        customerId: payload.customerId,
        warehouseId: payload.warehouseId,
        status: initialStatus,
        paymentStatus,
        currency,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxRate: totals.taxRate,
        taxAmount: totals.taxAmount,
        shippingCost: totals.shippingCost,
        grandTotal: totals.grandTotal,
        paidAmount,
        stockDeducted: shouldDeduct,
        notes: payload.notes ?? null,
        createdById: userId,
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
        customer: { select: { id: true, name: true, company: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        items: {
          include: {
            product: { select: { id: true, name: true, sku: true, unit: true } },
          },
        },
      },
    });

    if (shouldDeduct) {
      for (const item of payload.items) {
        await applyStockDeltaTx(tx, {
          organizationId,
          allowNegativeStock,
          productId: item.productId,
          warehouseId: payload.warehouseId,
          delta: -item.quantity,
          type: "SALE_DEDUCT",
          userId,
          referenceType: "SALES_ORDER",
          referenceId: created.id,
          reason: `Confirmed Sales Order ${orderNumber}`,
        });
      }
    }

    if (toDecimal(paidAmount).gt(0)) {
      await tx.transaction.create({
        data: {
          organizationId,
          type: "INCOME",
          category: "Sales Revenue",
          amount: paidAmount,
          currency,
          paymentMethod: payload.paymentMethod ?? "BANK_TRANSFER",
          status: "COMPLETED",
          salesOrderId: created.id,
          reference: orderNumber,
          description: `Payment for Sales Order ${orderNumber}`,
          createdById: userId,
        },
      });
    }

    await logActivity({
      organizationId,
      userId,
      action: "SALES_ORDER_CREATED",
      entityType: "SalesOrder",
      entityId: created.id,
      metadata: { orderNumber, status: initialStatus, grandTotal: created.grandTotal.toString() },
      tx,
    });

    return created;
  });

  await invalidateOrgCache(organizationId, ["analytics", "inventory"]);
  return order;
};

const listSalesOrders = async (organizationId: string, query: Record<string, unknown>) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "orderDate", "grandTotal", "status"]
  );

  const where: Prisma.SalesOrderWhereInput = {
    organizationId,
    deletedAt: null,
    ...(typeof query.status === "string" && query.status
      ? { status: query.status as SalesOrderStatus }
      : {}),
    ...(typeof query.paymentStatus === "string" && query.paymentStatus
      ? { paymentStatus: query.paymentStatus as PaymentStatus }
      : {}),
    ...(typeof query.customerId === "string" && query.customerId
      ? { customerId: query.customerId }
      : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search, mode: "insensitive" } },
            { customer: { name: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.salesOrder.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        customer: { select: { id: true, name: true, company: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        _count: { select: { items: true, shipments: true } },
      },
    }),
    prisma.salesOrder.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const getSalesOrderById = async (organizationId: string, id: string) => {
  const order = await prisma.salesOrder.findFirst({
    where: { id, organizationId, deletedAt: null },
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
      customer: true,
      warehouse: true,
      createdBy: { select: { id: true, name: true, email: true } },
      items: {
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true } },
        },
      },
      shipments: true,
      transactions: true,
    },
  });

  if (!order) throw new AppError(404, "Sales order not found");
  return order;
};

const updateSalesOrder = async (params: {
  organizationId: string;
  allowNegativeStock: boolean;
  userId: string;
  id: string;
  status?: SalesOrderStatus;
  paymentAmount?: number;
  paymentMethod?: PaymentMethod;
  notes?: string | null;
}) => {
  const existing = await prisma.salesOrder.findFirst({
    where: { id: params.id, organizationId: params.organizationId, deletedAt: null },
    include: { items: true },
  });

  if (!existing) throw new AppError(404, "Sales order not found");

  if (existing.status === "CANCELLED" && params.status && params.status !== "CANCELLED") {
    throw new AppError(400, "Cannot reactivate a cancelled sales order");
  }

  const nextStatus = params.status ?? existing.status;
  const deductStatuses: SalesOrderStatus[] = ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

  const updated = await prisma.$transaction(async (tx) => {
    let stockDeducted = existing.stockDeducted;

    // Prevent duplicate stock deductions using stockDeducted guard
    if (!stockDeducted && deductStatuses.includes(nextStatus)) {
      for (const item of existing.items) {
        await applyStockDeltaTx(tx, {
          organizationId: params.organizationId,
          allowNegativeStock: params.allowNegativeStock,
          productId: item.productId,
          warehouseId: existing.warehouseId,
          delta: -item.quantity,
          type: "SALE_DEDUCT",
          userId: params.userId,
          referenceType: "SALES_ORDER",
          referenceId: existing.id,
          reason: `Sales Order ${existing.orderNumber} (${nextStatus})`,
        });
      }
      stockDeducted = true;
    } else if (stockDeducted && nextStatus === "CANCELLED") {
      // Release deducted stock when order is cancelled
      for (const item of existing.items) {
        await applyStockDeltaTx(tx, {
          organizationId: params.organizationId,
          allowNegativeStock: true,
          productId: item.productId,
          warehouseId: existing.warehouseId,
          delta: item.quantity,
          type: "SALE_RELEASE",
          userId: params.userId,
          referenceType: "SALES_ORDER",
          referenceId: existing.id,
          reason: `Sales Order ${existing.orderNumber} cancelled — stock released`,
        });
      }
      stockDeducted = false;
    }

    let nextPaidAmount = existing.paidAmount;
    let nextPaymentStatus = existing.paymentStatus;

    if (params.paymentAmount && params.paymentAmount > 0) {
      const addedPayment = toPrismaDecimal(params.paymentAmount);
      nextPaidAmount = toPrismaDecimal(addMoney(existing.paidAmount, addedPayment));
      nextPaymentStatus = resolvePaymentStatus(nextPaidAmount, existing.grandTotal);

      await tx.transaction.create({
        data: {
          organizationId: params.organizationId,
          type: "INCOME",
          category: "Sales Revenue",
          amount: addedPayment,
          currency: existing.currency,
          paymentMethod: params.paymentMethod ?? "BANK_TRANSFER",
          status: "COMPLETED",
          salesOrderId: existing.id,
          reference: existing.orderNumber,
          description: `Payment received for Sales Order ${existing.orderNumber}`,
          createdById: params.userId,
        },
      });
    }

    const saved = await tx.salesOrder.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        stockDeducted,
        paidAmount: nextPaidAmount,
        paymentStatus: nextPaymentStatus,
        ...(params.notes !== undefined ? { notes: params.notes } : {}),
      },
      include: {
        customer: { select: { id: true, name: true } },
        warehouse: { select: { id: true, name: true } },
        items: { include: { product: { select: { id: true, name: true, sku: true } } } },
      },
    });

    if (params.status && params.status !== existing.status) {
      await createNotification({
        organizationId: params.organizationId,
        type: "ORDER_UPDATE",
        title: `Sales Order ${nextStatus}`,
        message: `Sales Order ${existing.orderNumber} moved from ${existing.status} to ${nextStatus}.`,
        metadata: { salesOrderId: existing.id, orderNumber: existing.orderNumber },
        tx,
      });
    }

    await logActivity({
      organizationId: params.organizationId,
      userId: params.userId,
      action: "SALES_ORDER_UPDATED",
      entityType: "SalesOrder",
      entityId: existing.id,
      metadata: { status: nextStatus, paymentStatus: nextPaymentStatus },
      tx,
    });

    return saved;
  });

  await invalidateOrgCache(params.organizationId, ["analytics", "inventory"]);
  return updated;
};

const deleteSalesOrder = async (organizationId: string, userId: string, id: string) => {
  const existing = await prisma.salesOrder.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Sales order not found");
  if ((existing.status !== "DRAFT" && existing.status !== "CANCELLED") || existing.stockDeducted) {
    throw new AppError(400, "Only DRAFT or CANCELLED sales orders without active stock deduction can be deleted");
  }

  const archived = await prisma.salesOrder.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    organizationId,
    userId,
    action: "SALES_ORDER_DELETED",
    entityType: "SalesOrder",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return archived;
};

export const salesOrdersService = {
  createSalesOrder,
  listSalesOrders,
  getSalesOrderById,
  updateSalesOrder,
  deleteSalesOrder,
};
