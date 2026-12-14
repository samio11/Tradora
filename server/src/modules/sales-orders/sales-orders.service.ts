import { metric } from "@vercel/functions";
import { Currency, PaymentMethod, PaymentStatus, Prisma, Role, SalesOrderStatus } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import {
  addMoney,
  calculateOrderTotals,
  toDecimal,
  toPrismaDecimal,
} from "../../shared/helpers/decimal.helper.js";
import { createNotification } from "../../shared/helpers/notification.helper.js";
import { generateOrderNumber } from "../../shared/helpers/sanitize.helper.js";
import { assertOrganizationAssignee } from "../../shared/helpers/assignment.helper.js";
import { ROLE_PERMISSIONS } from "../../shared/constants/rbac.js";
import { applyStockDeltaTx } from "../inventory/inventory.service.js";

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
  memberRole: Role,
  currency: Currency,
  defaultTaxRate: string,
  allowNegativeStock: boolean,
  payload: {
    customerId: string;
    warehouseId: string;
    status?: "DRAFT";
    discountAmount?: number;
    taxRate?: number;
    shippingCost?: number;
    paidAmount?: number;
    paymentMethod?: PaymentMethod;
    notes?: string;
    assignedToId?: string | null;
    items: Array<{ productId: string; quantity: number; unitPrice: number }>;
  }
) => {
  if (
    !ROLE_PERMISSIONS[memberRole].has("transaction:write") &&
    ((payload.paidAmount ?? 0) > 0 || payload.paymentMethod !== undefined)
  ) {
    throw new AppError(403, "Recording customer payments requires transaction permission");
  }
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
  const assignedToId = await assertOrganizationAssignee(organizationId, payload.assignedToId);

  const totals = calculateOrderTotals({
    items: payload.items,
    discountAmount: payload.discountAmount ?? 0,
    taxRate: payload.taxRate ?? defaultTaxRate,
    shippingCost: payload.shippingCost ?? 0,
  });

  const paidAmount = toPrismaDecimal(payload.paidAmount ?? 0);
  const paymentStatus = resolvePaymentStatus(paidAmount, totals.grandTotal);
  const initialStatus = payload.status ?? "DRAFT";
  const shouldDeduct = false;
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
  if (memberRole === "MANAGER") {
    const {
      subtotal,
      discountAmount,
      taxRate,
      taxAmount,
      shippingCost,
      grandTotal,
      paidAmount,
      paymentStatus,
      items,
      ...visibleOrder
    } = order;
    return {
      ...visibleOrder,
      items: items.map(({ unitPrice, totalPrice, ...item }) => item),
    };
  }
  return order;
};

const listSalesOrders = async (
  organizationId: string,
  query: Record<string, unknown>,
  userId?: string,
  role?: Role
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "orderDate", "grandTotal", "status"]
  );

  const where: Prisma.SalesOrderWhereInput = {
    organizationId,
    deletedAt: null,
    ...(role === "STAFF" ? { assignedToId: userId } : {}),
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

  const visibleItems =
    role === "STAFF" || role === "MANAGER"
      ? items.map(({ subtotal, discountAmount, taxRate, taxAmount, shippingCost, grandTotal, paidAmount, paymentStatus, ...item }) => item)
      : items;
  return { items: visibleItems, meta: buildPaginationMeta(page, limit, total) };
};

const getSalesOrderById = async (
  organizationId: string,
  id: string,
  userId?: string,
  role?: Role
) => {
  const order = await prisma.salesOrder.findFirst({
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
  if (role !== "STAFF" && role !== "MANAGER") return order;
  const {
    subtotal,
    discountAmount,
    taxRate,
    taxAmount,
    shippingCost,
    grandTotal,
    paidAmount,
    paymentStatus,
    transactions,
    customer,
    items,
    shipments,
    ...visibleOrder
  } = order;
  return {
    ...visibleOrder,
    customer: {
      id: customer.id,
      name: customer.name,
      company: customer.company,
      email: customer.email,
      phone: customer.phone,
      city: customer.city,
      country: customer.country,
    },
    items: items.map(({ unitPrice, totalPrice, ...item }) => item),
    shipments: shipments.map(({ shippingCost: _cost, ...shipment }) => shipment),
  };
};

const updateSalesOrder = async (params: {
  organizationId: string;
  allowNegativeStock: boolean;
  userId: string;
  id: string;
  memberRole: Role;
  status?: SalesOrderStatus;
  paymentAmount?: number;
  paymentMethod?: PaymentMethod;
  notes?: string | null;
  assignedToId?: string | null;
}) => {
  if (
    params.memberRole === "STAFF" &&
    (params.paymentAmount !== undefined ||
      params.paymentMethod !== undefined ||
      params.assignedToId !== undefined)
  ) {
    throw new AppError(403, "STAFF cannot change order pricing, payments, or assignments");
  }
  if (
    (params.paymentAmount !== undefined || params.paymentMethod !== undefined) &&
    !ROLE_PERMISSIONS[params.memberRole].has("transaction:write")
  ) {
    throw new AppError(403, "Recording customer payments requires transaction permission");
  }
  if (params.memberRole === "STAFF" && params.status && params.status !== "PROCESSING") {
    throw new AppError(403, "STAFF can update only the processing status of assigned sales orders");
  }
  if (
    params.status === "CONFIRMED" &&
    !ROLE_PERMISSIONS[params.memberRole].has("order:approve")
  ) {
    throw new AppError(403, "Sales order confirmation permission is required");
  }
  if (
    params.status === "CANCELLED" &&
    !ROLE_PERMISSIONS[params.memberRole].has("order:delete")
  ) {
    throw new AppError(403, "Sales order cancellation permission is required");
  }
  const assignedToId =
    params.assignedToId !== undefined
      ? await assertOrganizationAssignee(params.organizationId, params.assignedToId)
      : undefined;
  const existing = await prisma.salesOrder.findFirst({
    where: {
      id: params.id,
      organizationId: params.organizationId,
      deletedAt: null,
      ...(params.memberRole === "STAFF" ? { assignedToId: params.userId } : {}),
    },
    include: { items: true },
  });

  if (!existing) throw new AppError(404, "Sales order not found");

  if (existing.status === "CANCELLED" && params.status && params.status !== "CANCELLED") {
    throw new AppError(400, "Cannot reactivate a cancelled sales order");
  }

  const nextStatus = params.status ?? existing.status;
  const deductStatuses: SalesOrderStatus[] = ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];
  if (
    !existing.stockDeducted &&
    deductStatuses.includes(nextStatus) &&
    !ROLE_PERMISSIONS[params.memberRole].has("order:approve")
  ) {
    throw new AppError(403, "Order confirmation permission is required before stock is committed");
  }

  const hasPayment = params.paymentAmount !== undefined;
  const hasStatusChange = params.status !== undefined;
  const operation =
    hasPayment && hasStatusChange
      ? "payment_and_status"
      : hasPayment
        ? "payment"
        : hasStatusChange
          ? "status"
          : "other";
  const transactionStartedAt = performance.now();
  let transactionOutcome: "success" | "error" = "error";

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
        ...(params.assignedToId !== undefined ? { assignedToId } : {}),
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
  }, {
    maxWait: 10_000,
    timeout: 15_000,
  })
    .then((result) => {
      transactionOutcome = "success";
      return result;
    })
    .finally(() => {
      metric("sales_orders.update.transaction", 1, {
        operation,
        outcome: transactionOutcome,
      });
      metric(
        "sales_orders.update.transaction_duration_ms",
        performance.now() - transactionStartedAt,
        {
          operation,
          outcome: transactionOutcome,
        }
      );
    });

  await invalidateOrgCache(params.organizationId, ["analytics", "inventory"]);
  if (params.memberRole === "STAFF" || params.memberRole === "MANAGER") {
    return getSalesOrderById(
      params.organizationId,
      params.id,
      params.userId,
      params.memberRole
    );
  }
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
