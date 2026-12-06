import Decimal from "decimal.js";
import { Prisma, Role } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { getOrgCache, setOrgCache } from "../../integrations/redis/redis.service.js";
import { mulMoney, toFixedMoney } from "../../shared/helpers/decimal.helper.js";
import { inventoryService } from "../inventory/inventory.service.js";

const monthKey = (date: Date) =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;

const ACTIVE_SHIPMENT_STATUSES = ["PENDING", "PREPARING", "IN_TRANSIT", "OUT_FOR_DELIVERY"] as const;

const toNumber = (value: Decimal | string | number) => Number(toFixedMoney(value));

const toStatusCountMap = <T extends { status: string; _count: { id: number } }>(rows: T[]) =>
  Object.fromEntries(rows.map((row) => [row.status, row._count.id]));

/** Team-level overview shared by OWNER and ADMIN dashboards. */
const getTeamOverview = async (organizationId: string) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [totalTeamMembers, pendingInvitations, activeGroups, recentTeamActivities] =
    await Promise.all([
      prisma.organizationMember.count({ where: { organizationId } }),
      prisma.invitation.count({ where: { organizationId, status: "PENDING" } }),
      prisma.activityLog.groupBy({
        by: ["userId"],
        where: { organizationId, userId: { not: null }, createdAt: { gte: thirtyDaysAgo } },
      }),
      prisma.activityLog.findMany({
        where: { organizationId, entityType: { in: ["OrganizationMember", "Invitation"] } },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { id: true, name: true } } },
      }),
    ]);

  return {
    totalTeamMembers,
    activeMembers: activeGroups.length,
    pendingInvitations,
    recentTeamActivities,
  };
};

/** Per-member activity breakdown for the OWNER organization overview. */
const getMemberActivity = async (organizationId: string) => {
  const [members, grouped] = await Promise.all([
    prisma.organizationMember.findMany({
      where: { organizationId },
      orderBy: { createdAt: "asc" },
      take: 25,
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.activityLog.groupBy({
      by: ["userId"],
      where: { organizationId, userId: { not: null } },
      _count: { id: true },
      _max: { createdAt: true },
    }),
  ]);

  const stats = new Map(grouped.map((row) => [row.userId, row]));
  return members.map((member) => ({
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    actionCount: stats.get(member.userId)?._count.id ?? 0,
    lastActiveAt: stats.get(member.userId)?._max.createdAt ?? null,
  }));
};

const getManagerDashboardData = async (organizationId: string) => {
  const now = new Date();
  const activeShipmentStatuses = ACTIVE_SHIPMENT_STATUSES;
  const [
    totalProducts,
    totalSuppliers,
    totalCustomers,
    totalWarehouses,
    totalPurchaseOrders,
    totalSalesOrders,
    purchaseStatus,
    salesStatus,
    shipmentStatus,
    inventory,
    recentPurchaseOrders,
    recentSalesOrders,
    recentShipments,
    recentMovements,
    recentActivities,
    upcomingDeliveries,
    lowStockAlerts,
    activeSuppliers,
    delayedShipments,
    recentTransfers,
    recentSupplierActivities,
  ] = await Promise.all([
    prisma.product.count({ where: { organizationId, deletedAt: null } }),
    prisma.supplier.count({ where: { organizationId, deletedAt: null } }),
    prisma.customer.count({ where: { organizationId, deletedAt: null } }),
    prisma.warehouse.count({ where: { organizationId, deletedAt: null } }),
    prisma.purchaseOrder.count({ where: { organizationId, deletedAt: null } }),
    prisma.salesOrder.count({ where: { organizationId, deletedAt: null } }),
    prisma.purchaseOrder.groupBy({
      by: ["status"],
      where: { organizationId, deletedAt: null },
      _count: { id: true },
    }),
    prisma.salesOrder.groupBy({
      by: ["status"],
      where: { organizationId, deletedAt: null },
      _count: { id: true },
    }),
    prisma.shipment.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { id: true },
    }),
    prisma.inventory.findMany({
      where: { organizationId, product: { deletedAt: null }, warehouse: { deletedAt: null } },
      include: {
        product: { select: { costPrice: true, minStockLevel: true } },
        warehouse: { select: { id: true, name: true } },
      },
    }),
    prisma.purchaseOrder.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, orderNumber: true, status: true, updatedAt: true },
    }),
    prisma.salesOrder.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, orderNumber: true, status: true, updatedAt: true },
    }),
    prisma.shipment.findMany({
      where: { organizationId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, shipmentNumber: true, status: true, carrier: true, updatedAt: true },
    }),
    prisma.stockMovement.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true } },
      },
    }),
    prisma.activityLog.findMany({
      where: {
        organizationId,
        entityType: {
          in: ["Inventory", "StockMovement", "PurchaseOrder", "SalesOrder", "Shipment", "Supplier", "Product", "Warehouse"],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { user: { select: { id: true, name: true } } },
    }),
    prisma.shipment.findMany({
      where: { organizationId, status: { in: [...activeShipmentStatuses] } },
      orderBy: { estimatedDeliveryDate: "asc" },
      take: 5,
      select: {
        id: true,
        shipmentNumber: true,
        carrier: true,
        status: true,
        estimatedDeliveryDate: true,
      },
    }),
    inventoryService.getLowStockAlerts(organizationId),
    prisma.supplier.count({ where: { organizationId, deletedAt: null, status: "ACTIVE" } }),
    prisma.shipment.count({
      where: {
        organizationId,
        status: { in: [...activeShipmentStatuses] },
        estimatedDeliveryDate: { lt: now },
      },
    }),
    prisma.stockMovement.findMany({
      where: { organizationId, type: { in: ["TRANSFER_OUT", "TRANSFER_IN"] } },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true } },
      },
    }),
    prisma.activityLog.findMany({
      where: { organizationId, entityType: "Supplier" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { user: { select: { id: true, name: true } } },
    }),
  ]);

  let totalInventoryValue = new Decimal(0);
  const stockByWarehouse = new Map<string, { warehouse: string; units: number; value: Decimal }>();
  for (const entry of inventory) {
    const value = mulMoney(entry.quantity, entry.product.costPrice);
    totalInventoryValue = totalInventoryValue.plus(value);
    const summary = stockByWarehouse.get(entry.warehouseId) ?? {
      warehouse: entry.warehouse.name,
      units: 0,
      value: new Decimal(0),
    };
    summary.units += entry.quantity;
    summary.value = summary.value.plus(value);
    stockByWarehouse.set(entry.warehouseId, summary);
  }

  const outOfStockAlerts = lowStockAlerts.filter((item) => item.totalStock <= 0);

  const poStatus = toStatusCountMap(purchaseStatus);
  const soStatus = toStatusCountMap(salesStatus);
  const deliveryStatus = toStatusCountMap(shipmentStatus);

  return {
    experience: "MANAGER",
    kpis: {
      totalProducts,
      totalSuppliers,
      totalCustomers,
      totalWarehouses,
      totalInventoryValue: toFixedMoney(totalInventoryValue),
      totalAvailableStock: inventory.reduce((sum, entry) => sum + entry.quantity - entry.reservedQuantity, 0),
      lowStockProducts: lowStockAlerts.length,
      outOfStockProducts: outOfStockAlerts.length,
      totalPurchaseOrders,
      pendingPurchaseOrders: poStatus.PENDING ?? 0,
      approvedPurchaseOrders: poStatus.APPROVED ?? 0,
      partiallyReceivedOrders: poStatus.PARTIALLY_RECEIVED ?? 0,
      totalSalesOrders,
      pendingSalesOrders: soStatus.DRAFT ?? 0,
      processingOrders: soStatus.PROCESSING ?? 0,
      completedOrders: soStatus.DELIVERED ?? 0,
      pendingShipments: activeShipmentStatuses.reduce((sum, status) => sum + (deliveryStatus[status] ?? 0), 0),
      preparingShipments: deliveryStatus.PREPARING ?? 0,
      inTransitShipments: deliveryStatus.IN_TRANSIT ?? 0,
      outForDeliveryShipments: deliveryStatus.OUT_FOR_DELIVERY ?? 0,
      delayedShipments,
      activeSuppliers,
    },
    charts: {
      warehouseStockDistribution: Array.from(stockByWarehouse.values()).map(({ warehouse, units }) => ({
        warehouse,
        units,
      })),
      orderStatusDistribution: {
        purchaseOrders: poStatus,
        salesOrders: soStatus,
      },
    },
    supplierOverview: {
      totalSuppliers,
      activeSuppliers,
      recentSupplierActivities,
      recentPurchaseHistory: recentPurchaseOrders,
    },
    shipmentOverview: {
      pending: deliveryStatus.PENDING ?? 0,
      preparing: deliveryStatus.PREPARING ?? 0,
      inTransit: deliveryStatus.IN_TRANSIT ?? 0,
      outForDelivery: deliveryStatus.OUT_FOR_DELIVERY ?? 0,
      delayed: delayedShipments,
      upcomingDeliveries,
    },
    operationalAlerts: {
      lowStockAlerts: lowStockAlerts.slice(0, 10),
      outOfStockAlerts: outOfStockAlerts.slice(0, 10),
      pendingPurchaseOrderApprovals: poStatus.PENDING ?? 0,
      delayedShipments,
      pendingDeliveries: upcomingDeliveries.length,
      inventoryTransferRequests: recentTransfers,
    },
    recentOrders: { purchaseOrders: recentPurchaseOrders, salesOrders: recentSalesOrders },
    recentShipments,
    recentMovements,
    recentTransfers,
    recentActivities,
    lowStockAlerts: lowStockAlerts.slice(0, 10),
    upcomingDeliveries,
    shipmentStatus: deliveryStatus,
  };
};

const getStaffDashboardData = async (organizationId: string, userId: string) => {
  const [
    tasks,
    purchaseOrders,
    salesOrders,
    shipments,
    inventory,
    recentActivities,
    notifications,
    recentMovements,
  ] = await Promise.all([
    prisma.task.findMany({
      where: { organizationId, assignedToId: userId, status: { in: ["OPEN", "IN_PROGRESS"] } },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      take: 10,
      select: { id: true, title: true, status: true, dueDate: true },
    }),
    prisma.purchaseOrder.findMany({
      where: { organizationId, assignedToId: userId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        expectedDate: true,
        items: { select: { quantity: true, receivedQuantity: true } },
      },
    }),
    prisma.salesOrder.findMany({
      where: { organizationId, assignedToId: userId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: { id: true, orderNumber: true, status: true, updatedAt: true },
    }),
    prisma.shipment.findMany({
      where: {
        organizationId,
        OR: [{ assignedToId: userId }, { salesOrder: { assignedToId: userId } }],
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        shipmentNumber: true,
        status: true,
        carrier: true,
        estimatedDeliveryDate: true,
      },
    }),
    prisma.inventory.findMany({
      where: {
        organizationId,
        warehouse: { assignedToId: userId, deletedAt: null },
        product: { deletedAt: null },
      },
      select: {
        quantity: true,
        reservedQuantity: true,
        product: { select: { id: true, name: true, sku: true, unit: true, minStockLevel: true } },
        warehouse: { select: { name: true } },
      },
    }),
    prisma.activityLog.findMany({
      where: { organizationId, userId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, action: true, entityType: true, createdAt: true },
    }),
    prisma.notification.findMany({
      where: { organizationId, userId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, title: true, message: true, type: true, isRead: true, createdAt: true },
    }),
    prisma.stockMovement.findMany({
      where: { organizationId, warehouse: { assignedToId: userId } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true } },
      },
    }),
  ]);
  const lowStock = inventory.filter((entry) => entry.quantity <= entry.product.minStockLevel);
  const [assignedTaskCount, myPendingTasks, completedTasks, assignedShipmentStatuses] =
    await Promise.all([
      prisma.task.count({
        where: { organizationId, assignedToId: userId, status: { in: ["OPEN", "IN_PROGRESS"] } },
      }),
      prisma.task.count({
        where: { organizationId, assignedToId: userId, status: "OPEN" },
      }),
      prisma.task.count({
        where: { organizationId, assignedToId: userId, status: "COMPLETED" },
      }),
      prisma.shipment.groupBy({
        by: ["status"],
        where: {
          organizationId,
          OR: [{ assignedToId: userId }, { salesOrder: { assignedToId: userId } }],
        },
        _count: { id: true },
      }),
    ]);
  const assignedShipmentStatus = toStatusCountMap(assignedShipmentStatuses);
  const assignedShipmentCount = Object.values(assignedShipmentStatus).reduce(
    (sum, count) => sum + count,
    0
  );
  const ordersRequiringAction =
    purchaseOrders.filter((po) => ["APPROVED", "PARTIALLY_RECEIVED"].includes(po.status)).length +
    salesOrders.filter((so) => ["CONFIRMED", "PROCESSING"].includes(so.status)).length;
  const availableProducts = new Set(inventory.map((entry) => entry.product.id)).size;
  const activeShipmentStatuses: string[] = [...ACTIVE_SHIPMENT_STATUSES];

  return {
    experience: "STAFF",
    kpis: {
      myOpenTasks: assignedTaskCount,
      myPendingTasks,
      myCompletedTasks: completedTasks,
      assignedPurchaseOrders: purchaseOrders.length,
      assignedSalesOrders: salesOrders.length,
      assignedShipments: assignedShipmentCount,
      availableStock: inventory.reduce(
        (sum, entry) => sum + entry.quantity - entry.reservedQuantity,
        0
      ),
      availableProducts,
      ordersRequiringAction,
      lowStockProducts: lowStock.length,
    },
    tasks,
    recentActivities,
    notifications,
    assignedPurchaseOrders: purchaseOrders,
    assignedSalesOrders: salesOrders,
    assignedShipments: shipments,
    shipmentOverview: {
      assigned: assignedShipmentCount,
      pendingDeliveries: activeShipmentStatuses.reduce(
        (sum, status) => sum + (assignedShipmentStatus[status] ?? 0),
        0
      ),
      preparing: assignedShipmentStatus.PREPARING ?? 0,
      inTransit: assignedShipmentStatus.IN_TRANSIT ?? 0,
      upcomingDeliveryTasks: shipments
        .filter((s) => s.estimatedDeliveryDate)
        .sort(
          (a, b) =>
            new Date(a.estimatedDeliveryDate as Date).getTime() -
            new Date(b.estimatedDeliveryDate as Date).getTime()
        )
        .slice(0, 5),
    },
    inventory: inventory.map(({ product, warehouse, quantity, reservedQuantity }) => ({
      product,
      warehouse,
      quantity,
      availableQuantity: quantity - reservedQuantity,
    })),
    recentMovements,
    lowStockAlerts: lowStock.map(({ product, warehouse, quantity }) => ({
      ...product,
      warehouse: warehouse.name,
      quantity,
    })),
  };
};

const getOwnerDashboardData = async (
  organizationId: string,
  query: Record<string, unknown>
) => {
  const startDateStr = typeof query.startDate === "string" ? query.startDate : "";
  const endDateStr = typeof query.endDate === "string" ? query.endDate : "";
  const cacheSuffix = `owner:${startDateStr || "default"}:${endDateStr || "default"}`;

  const cached = await getOrgCache<Record<string, unknown>>(organizationId, "analytics", cacheSuffix);
  if (cached) {
    return { ...cached, cached: true };
  }

  const now = new Date();
  const startDate = startDateStr
    ? new Date(startDateStr)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endDate = endDateStr ? new Date(endDateStr) : now;
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

  const [
    totalProducts,
    totalSuppliers,
    totalCustomers,
    totalWarehouses,
    totalPurchaseOrders,
    totalSalesOrders,
    purchaseStatus,
    salesStatus,
    shipmentStatus,
    inventories,
    transactionsInPeriod,
    transactions6m,
    transactionTotals,
    purchaseOrders6m,
    salesOrders6m,
    supplierGroups,
    outstandingSalesOrders,
    outstandingPurchaseOrders,
    expenseByPurchaseOrder,
    recentPurchaseOrders,
    recentSalesOrders,
    recentTransactions,
    recentStockMovements,
    orgActivities,
    upcomingDeliveries,
    topSellingRaw,
    lowStockAlerts,
    teamOverview,
    memberActivity,
  ] = await Promise.all([
    prisma.product.count({ where: { organizationId, deletedAt: null } }),
    prisma.supplier.count({ where: { organizationId, deletedAt: null } }),
    prisma.customer.count({ where: { organizationId, deletedAt: null } }),
    prisma.warehouse.count({ where: { organizationId, deletedAt: null } }),
    prisma.purchaseOrder.count({ where: { organizationId, deletedAt: null } }),
    prisma.salesOrder.count({ where: { organizationId, deletedAt: null } }),
    prisma.purchaseOrder.groupBy({
      by: ["status"],
      where: { organizationId, deletedAt: null },
      _count: { id: true },
    }),
    prisma.salesOrder.groupBy({
      by: ["status"],
      where: { organizationId, deletedAt: null },
      _count: { id: true },
    }),
    prisma.shipment.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { id: true },
    }),
    prisma.inventory.findMany({
      where: { organizationId, product: { deletedAt: null }, warehouse: { deletedAt: null } },
      include: {
        product: { select: { costPrice: true, category: { select: { name: true } } } },
        warehouse: { select: { id: true, name: true } },
      },
    }),
    prisma.transaction.findMany({
      where: {
        organizationId,
        status: "COMPLETED",
        transactionDate: { gte: startDate, lte: endDate },
      },
    }),
    prisma.transaction.findMany({
      where: { organizationId, status: "COMPLETED", transactionDate: { gte: sixMonthsAgo } },
    }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: { organizationId, status: "COMPLETED" },
      _sum: { amount: true },
    }),
    prisma.purchaseOrder.findMany({
      where: { organizationId, deletedAt: null, orderDate: { gte: sixMonthsAgo } },
      select: { status: true, grandTotal: true, orderDate: true },
    }),
    prisma.salesOrder.findMany({
      where: { organizationId, deletedAt: null, orderDate: { gte: sixMonthsAgo } },
      select: { status: true, grandTotal: true, orderDate: true },
    }),
    prisma.purchaseOrder.groupBy({
      by: ["supplierId"],
      where: { organizationId, deletedAt: null, status: { not: "CANCELLED" } },
      _sum: { grandTotal: true },
      _count: { id: true },
      orderBy: { _sum: { grandTotal: "desc" } },
      take: 5,
    }),
    prisma.salesOrder.findMany({
      where: { organizationId, deletedAt: null, status: { not: "CANCELLED" } },
      select: { grandTotal: true, paidAmount: true },
    }),
    prisma.purchaseOrder.findMany({
      where: { organizationId, deletedAt: null, status: { not: "CANCELLED" } },
      select: { id: true, grandTotal: true },
    }),
    prisma.transaction.groupBy({
      by: ["purchaseOrderId"],
      where: {
        organizationId,
        status: "COMPLETED",
        type: "EXPENSE",
        purchaseOrderId: { not: null },
      },
      _sum: { amount: true },
    }),
    prisma.purchaseOrder.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { supplier: { select: { name: true } } },
    }),
    prisma.salesOrder.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { customer: { select: { name: true } } },
    }),
    prisma.transaction.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        type: true,
        category: true,
        amount: true,
        currency: true,
        status: true,
        transactionDate: true,
      },
    }),
    prisma.stockMovement.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true } },
      },
    }),
    prisma.activityLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.shipment.findMany({
      where: { organizationId, status: { in: [...ACTIVE_SHIPMENT_STATUSES] } },
      orderBy: { estimatedDeliveryDate: "asc" },
      take: 5,
      include: {
        salesOrder: {
          select: { orderNumber: true, customer: { select: { name: true } } },
        },
      },
    }),
    prisma.salesOrderItem.groupBy({
      by: ["productId"],
      where: { salesOrder: { organizationId, deletedAt: null, status: { not: "CANCELLED" } } },
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    inventoryService.getLowStockAlerts(organizationId),
    getTeamOverview(organizationId),
    getMemberActivity(organizationId),
  ]);

  let totalInventoryValue = new Decimal(0);
  const warehouseSummary = new Map<string, { warehouse: string; units: number; value: Decimal }>();
  const categorySummary = new Map<string, number>();
  for (const inv of inventories) {
    const value = mulMoney(inv.quantity, inv.product.costPrice);
    totalInventoryValue = totalInventoryValue.plus(value);
    const prev = warehouseSummary.get(inv.warehouseId) ?? {
      warehouse: inv.warehouse.name,
      units: 0,
      value: new Decimal(0),
    };
    prev.units += inv.quantity;
    prev.value = prev.value.plus(value);
    warehouseSummary.set(inv.warehouseId, prev);

    const category = inv.product.category?.name ?? "Uncategorized";
    categorySummary.set(category, (categorySummary.get(category) ?? 0) + inv.quantity);
  }

  let monthlyRevenue = new Decimal(0);
  let monthlyExpenses = new Decimal(0);
  for (const tx of transactionsInPeriod) {
    const amt = new Decimal(tx.amount.toString());
    if (tx.type === "INCOME") monthlyRevenue = monthlyRevenue.plus(amt);
    else monthlyExpenses = monthlyExpenses.plus(amt);
  }

  const totalsByType = new Map(
    transactionTotals.map((row) => [row.type, row._sum.amount ?? new Decimal(0)])
  );
  const totalRevenue = totalsByType.get("INCOME") ?? new Decimal(0);
  const totalExpenses = totalsByType.get("EXPENSE") ?? new Decimal(0);

  // Monthly Revenue vs Expenses (last 6 months)
  const revExpMap = new Map<string, { month: string; revenue: Decimal; expenses: Decimal }>();
  for (const tx of transactions6m) {
    const key = monthKey(tx.transactionDate);
    const entry = revExpMap.get(key) ?? {
      month: key,
      revenue: new Decimal(0),
      expenses: new Decimal(0),
    };
    if (tx.type === "INCOME") entry.revenue = entry.revenue.plus(tx.amount.toString());
    else entry.expenses = entry.expenses.plus(tx.amount.toString());
    revExpMap.set(key, entry);
  }
  const monthlySummary = Array.from(revExpMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((row) => ({
      month: row.month,
      revenue: toNumber(row.revenue),
      expenses: toNumber(row.expenses),
      netProfit: toNumber(row.revenue.minus(row.expenses)),
    }));

  // Purchase vs Sales chart
  const poVsSoMap = new Map<string, { month: string; purchases: Decimal; sales: Decimal }>();
  for (const po of purchaseOrders6m) {
    const key = monthKey(po.orderDate);
    const entry = poVsSoMap.get(key) ?? { month: key, purchases: new Decimal(0), sales: new Decimal(0) };
    entry.purchases = entry.purchases.plus(po.grandTotal.toString());
    poVsSoMap.set(key, entry);
  }
  for (const so of salesOrders6m) {
    const key = monthKey(so.orderDate);
    const entry = poVsSoMap.get(key) ?? { month: key, purchases: new Decimal(0), sales: new Decimal(0) };
    entry.sales = entry.sales.plus(so.grandTotal.toString());
    poVsSoMap.set(key, entry);
  }

  // Outstanding payments
  let outstandingCustomerPayments = new Decimal(0);
  for (const so of outstandingSalesOrders) {
    const remaining = new Decimal(so.grandTotal.toString()).minus(so.paidAmount.toString());
    if (remaining.greaterThan(0)) outstandingCustomerPayments = outstandingCustomerPayments.plus(remaining);
  }
  const paidByPurchaseOrder = new Map(
    expenseByPurchaseOrder.map((row) => [row.purchaseOrderId, row._sum.amount ?? new Decimal(0)])
  );
  let outstandingSupplierPayments = new Decimal(0);
  for (const po of outstandingPurchaseOrders) {
    const paid = paidByPurchaseOrder.get(po.id) ?? new Decimal(0);
    const remaining = new Decimal(po.grandTotal.toString()).minus(paid);
    if (remaining.greaterThan(0)) outstandingSupplierPayments = outstandingSupplierPayments.plus(remaining);
  }

  // Best performing suppliers
  const suppliersMeta = supplierGroups.length
    ? await prisma.supplier.findMany({
        where: { id: { in: supplierGroups.map((group) => group.supplierId) }, organizationId },
        select: { id: true, name: true, company: true },
      })
    : [];
  const supplierLookup = new Map(suppliersMeta.map((supplier) => [supplier.id, supplier]));
  const bestPerformingSuppliers = supplierGroups.map((group) => ({
    supplierId: group.supplierId,
    name: supplierLookup.get(group.supplierId)?.name ?? "Unknown supplier",
    company: supplierLookup.get(group.supplierId)?.company ?? null,
    orderCount: group._count.id,
    totalPurchases: toFixedMoney(group._sum.grandTotal ?? 0),
  }));

  // Top selling products
  const topProductIds = topSellingRaw.map((row) => row.productId);
  const topProductsMeta = topProductIds.length
    ? await prisma.product.findMany({
        where: { id: { in: topProductIds }, organizationId },
        select: { id: true, name: true, sku: true, unit: true },
      })
    : [];
  const productLookup = new Map(topProductsMeta.map((product) => [product.id, product]));
  const topSellingProducts = topSellingRaw.map((row) => ({
    productId: row.productId,
    name: productLookup.get(row.productId)?.name ?? "Unknown",
    sku: productLookup.get(row.productId)?.sku ?? "",
    quantitySold: row._sum.quantity ?? 0,
    totalRevenue: toFixedMoney(row._sum.totalPrice ?? 0),
  }));

  const poStatus = toStatusCountMap(purchaseStatus);
  const soStatus = toStatusCountMap(salesStatus);
  const shipmentStatusCount = toStatusCountMap(shipmentStatus);

  const payload = {
    experience: "OWNER" as const,
    period: { startDate: startDate.toISOString(), endDate: endDate.toISOString() },
    businessOverview: {
      totalProducts,
      totalSuppliers,
      totalCustomers,
      totalWarehouses,
      totalInventoryValue: toFixedMoney(totalInventoryValue),
      totalPurchaseOrders,
      totalSalesOrders,
      pendingPurchaseOrders: (poStatus.PENDING ?? 0) + (poStatus.DRAFT ?? 0),
      pendingSalesOrders: soStatus.DRAFT ?? 0,
      pendingShipments: ACTIVE_SHIPMENT_STATUSES.reduce(
        (sum, status) => sum + (shipmentStatusCount[status] ?? 0),
        0
      ),
      monthlyRevenue: toFixedMoney(monthlyRevenue),
      monthlyExpenses: toFixedMoney(monthlyExpenses),
      estimatedProfit: toFixedMoney(monthlyRevenue.minus(monthlyExpenses)),
      lowStockProducts: lowStockAlerts.length,
    },
    financialOverview: {
      totalRevenue: toFixedMoney(totalRevenue),
      totalExpenses: toFixedMoney(totalExpenses),
      netProfit: toFixedMoney(totalRevenue.minus(totalExpenses)),
      outstandingCustomerPayments: toFixedMoney(outstandingCustomerPayments),
      outstandingSupplierPayments: toFixedMoney(outstandingSupplierPayments),
      monthlySummary,
    },
    charts: {
      monthlyRevenueVsExpenses: monthlySummary.map((row) => ({
        month: row.month,
        revenue: row.revenue,
        expenses: row.expenses,
      })),
      purchaseVsSales: Array.from(poVsSoMap.values())
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((row) => ({
          month: row.month,
          purchases: toNumber(row.purchases),
          sales: toNumber(row.sales),
        })),
      inventoryDistribution: Array.from(categorySummary.entries()).map(([name, value]) => ({
        name,
        value,
      })),
      orderStatusDistribution: {
        purchaseOrders: poStatus,
        salesOrders: soStatus,
      },
    },
    businessAnalytics: {
      topSellingProducts,
      bestPerformingSuppliers,
      warehousePerformance: Array.from(warehouseSummary.values()).map((row) => ({
        warehouse: row.warehouse,
        units: row.units,
        value: toNumber(row.value),
      })),
    },
    operationalOverview: {
      recentPurchaseOrders,
      recentSalesOrders,
      recentTransactions,
      recentStockMovements,
      upcomingDeliveries,
      lowStockAlerts: lowStockAlerts.slice(0, 10),
      recentTeamActivities: teamOverview.recentTeamActivities,
    },
    organizationOverview: {
      totalTeamMembers: teamOverview.totalTeamMembers,
      activeMembers: teamOverview.activeMembers,
      pendingInvitations: teamOverview.pendingInvitations,
      teamMemberActivity: memberActivity,
      recentOrganizationActivities: orgActivities,
    },
  };

  await setOrgCache(organizationId, "analytics", payload, 60, cacheSuffix);
  return payload;
};

const getAdminDashboardData = async (organizationId: string) => {
  const cacheSuffix = "admin:default";
  const cached = await getOrgCache<Record<string, unknown>>(organizationId, "analytics", cacheSuffix);
  if (cached) {
    return { ...cached, cached: true };
  }

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

  const [
    totalProducts,
    totalSuppliers,
    totalCustomers,
    totalWarehouses,
    totalPurchaseOrders,
    totalSalesOrders,
    purchaseStatus,
    salesStatus,
    shipmentStatus,
    inventories,
    monthTransactions,
    transactions6m,
    outstandingSalesOrders,
    outstandingPurchaseOrders,
    expenseByPurchaseOrder,
    productActivity,
    supplierActivity,
    inventoryActivity,
    recentPurchaseOrders,
    recentSalesOrders,
    recentShipments,
    recentStockMovements,
    upcomingDeliveries,
    lowStockAlerts,
    teamOverview,
  ] = await Promise.all([
    prisma.product.count({ where: { organizationId, deletedAt: null } }),
    prisma.supplier.count({ where: { organizationId, deletedAt: null } }),
    prisma.customer.count({ where: { organizationId, deletedAt: null } }),
    prisma.warehouse.count({ where: { organizationId, deletedAt: null } }),
    prisma.purchaseOrder.count({ where: { organizationId, deletedAt: null } }),
    prisma.salesOrder.count({ where: { organizationId, deletedAt: null } }),
    prisma.purchaseOrder.groupBy({
      by: ["status"],
      where: { organizationId, deletedAt: null },
      _count: { id: true },
    }),
    prisma.salesOrder.groupBy({
      by: ["status"],
      where: { organizationId, deletedAt: null },
      _count: { id: true },
    }),
    prisma.shipment.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { id: true },
    }),
    prisma.inventory.findMany({
      where: { organizationId, product: { deletedAt: null }, warehouse: { deletedAt: null } },
      include: {
        product: { select: { costPrice: true, category: { select: { name: true } } } },
        warehouse: { select: { id: true, name: true } },
      },
    }),
    prisma.transaction.findMany({
      where: { organizationId, status: "COMPLETED", transactionDate: { gte: monthStart } },
    }),
    prisma.transaction.findMany({
      where: { organizationId, status: "COMPLETED", transactionDate: { gte: sixMonthsAgo } },
    }),
    prisma.salesOrder.findMany({
      where: { organizationId, deletedAt: null, status: { not: "CANCELLED" } },
      select: { grandTotal: true, paidAmount: true },
    }),
    prisma.purchaseOrder.findMany({
      where: { organizationId, deletedAt: null, status: { not: "CANCELLED" } },
      select: { id: true, grandTotal: true },
    }),
    prisma.transaction.groupBy({
      by: ["purchaseOrderId"],
      where: {
        organizationId,
        status: "COMPLETED",
        type: "EXPENSE",
        purchaseOrderId: { not: null },
      },
      _sum: { amount: true },
    }),
    prisma.activityLog.findMany({
      where: { organizationId, entityType: "Product" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { user: { select: { id: true, name: true } } },
    }),
    prisma.activityLog.findMany({
      where: { organizationId, entityType: "Supplier" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { user: { select: { id: true, name: true } } },
    }),
    prisma.activityLog.findMany({
      where: { organizationId, entityType: "Inventory" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { user: { select: { id: true, name: true } } },
    }),
    prisma.purchaseOrder.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { supplier: { select: { name: true } } },
    }),
    prisma.salesOrder.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { customer: { select: { name: true } } },
    }),
    prisma.shipment.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        shipmentNumber: true,
        status: true,
        carrier: true,
        createdAt: true,
      },
    }),
    prisma.stockMovement.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true } },
      },
    }),
    prisma.shipment.findMany({
      where: { organizationId, status: { in: [...ACTIVE_SHIPMENT_STATUSES] } },
      orderBy: { estimatedDeliveryDate: "asc" },
      take: 5,
      select: {
        id: true,
        shipmentNumber: true,
        carrier: true,
        status: true,
        estimatedDeliveryDate: true,
      },
    }),
    inventoryService.getLowStockAlerts(organizationId),
    getTeamOverview(organizationId),
  ]);

  let totalInventoryValue = new Decimal(0);
  const warehouseSummary = new Map<string, { warehouse: string; units: number; value: Decimal }>();
  const categorySummary = new Map<string, number>();
  for (const inv of inventories) {
    const value = mulMoney(inv.quantity, inv.product.costPrice);
    totalInventoryValue = totalInventoryValue.plus(value);
    const prev = warehouseSummary.get(inv.warehouseId) ?? {
      warehouse: inv.warehouse.name,
      units: 0,
      value: new Decimal(0),
    };
    prev.units += inv.quantity;
    prev.value = prev.value.plus(value);
    warehouseSummary.set(inv.warehouseId, prev);

    const category = inv.product.category?.name ?? "Uncategorized";
    categorySummary.set(category, (categorySummary.get(category) ?? 0) + inv.quantity);
  }

  let monthlyRevenue = new Decimal(0);
  let monthlyExpenses = new Decimal(0);
  for (const tx of monthTransactions) {
    const amt = new Decimal(tx.amount.toString());
    if (tx.type === "INCOME") monthlyRevenue = monthlyRevenue.plus(amt);
    else monthlyExpenses = monthlyExpenses.plus(amt);
  }

  const revExpMap = new Map<string, { month: string; revenue: Decimal; expenses: Decimal }>();
  for (const tx of transactions6m) {
    const key = monthKey(tx.transactionDate);
    const entry = revExpMap.get(key) ?? {
      month: key,
      revenue: new Decimal(0),
      expenses: new Decimal(0),
    };
    if (tx.type === "INCOME") entry.revenue = entry.revenue.plus(tx.amount.toString());
    else entry.expenses = entry.expenses.plus(tx.amount.toString());
    revExpMap.set(key, entry);
  }
  const revenueVsExpenses = Array.from(revExpMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((row) => ({
      month: row.month,
      revenue: toNumber(row.revenue),
      expenses: toNumber(row.expenses),
    }));

  let outstandingCustomerPayments = new Decimal(0);
  for (const so of outstandingSalesOrders) {
    const remaining = new Decimal(so.grandTotal.toString()).minus(so.paidAmount.toString());
    if (remaining.greaterThan(0)) outstandingCustomerPayments = outstandingCustomerPayments.plus(remaining);
  }
  const paidByPurchaseOrder = new Map(
    expenseByPurchaseOrder.map((row) => [row.purchaseOrderId, row._sum.amount ?? new Decimal(0)])
  );
  let outstandingSupplierPayments = new Decimal(0);
  for (const po of outstandingPurchaseOrders) {
    const paid = paidByPurchaseOrder.get(po.id) ?? new Decimal(0);
    const remaining = new Decimal(po.grandTotal.toString()).minus(paid);
    if (remaining.greaterThan(0)) outstandingSupplierPayments = outstandingSupplierPayments.plus(remaining);
  }

  const poStatus = toStatusCountMap(purchaseStatus);
  const soStatus = toStatusCountMap(salesStatus);
  const shipmentStatusCount = toStatusCountMap(shipmentStatus);

  const payload = {
    experience: "ADMIN" as const,
    businessOverview: {
      totalProducts,
      totalSuppliers,
      totalCustomers,
      totalWarehouses,
      totalInventoryValue: toFixedMoney(totalInventoryValue),
      totalPurchaseOrders,
      totalSalesOrders,
      pendingPurchaseOrders: (poStatus.PENDING ?? 0) + (poStatus.DRAFT ?? 0),
      pendingSalesOrders: soStatus.DRAFT ?? 0,
      pendingShipments: ACTIVE_SHIPMENT_STATUSES.reduce(
        (sum, status) => sum + (shipmentStatusCount[status] ?? 0),
        0
      ),
      lowStockProducts: lowStockAlerts.length,
    },
    financialSummary: {
      monthlyRevenue: toFixedMoney(monthlyRevenue),
      monthlyExpenses: toFixedMoney(monthlyExpenses),
      outstandingCustomerPayments: toFixedMoney(outstandingCustomerPayments),
      outstandingSupplierPayments: toFixedMoney(outstandingSupplierPayments),
      revenueVsExpenses,
    },
    operationalPerformance: {
      purchaseOrderStatus: poStatus,
      salesOrderStatus: soStatus,
      inventoryOverview: Array.from(categorySummary.entries()).map(([name, value]) => ({
        name,
        value,
      })),
      warehouseStockDistribution: Array.from(warehouseSummary.values()).map((row) => ({
        warehouse: row.warehouse,
        units: row.units,
        value: toNumber(row.value),
      })),
      lowStockAlerts: lowStockAlerts.slice(0, 10),
      pendingDeliveries: upcomingDeliveries,
      recentStockMovements,
    },
    teamOverview,
    recentActivities: {
      recentlyCreatedOrders: {
        purchaseOrders: recentPurchaseOrders,
        salesOrders: recentSalesOrders,
      },
      recentlyUpdatedProducts: productActivity,
      recentInventoryChanges: inventoryActivity,
      recentSupplierUpdates: supplierActivity,
      recentShipments,
      recentTeamActivities: teamOverview.recentTeamActivities,
    },
  };

  await setOrgCache(organizationId, "analytics", payload, 60, cacheSuffix);
  return payload;
};

const getDashboardData = async (
  organizationId: string,
  query: Record<string, unknown>,
  memberRole: Role,
  userId: string
) => {
  if (memberRole === "OWNER") return getOwnerDashboardData(organizationId, query);
  if (memberRole === "ADMIN") return getAdminDashboardData(organizationId);
  if (memberRole === "MANAGER") return getManagerDashboardData(organizationId);
  return getStaffDashboardData(organizationId, userId);
};

const listActivityLogs = async (
  organizationId: string,
  query: Record<string, unknown>,
  memberRole: Role,
  userId: string
) => {
  const { page, limit, skip } = parsePagination(query, ["createdAt"]);
  const operationalTypes = [
    "Inventory",
    "StockMovement",
    "PurchaseOrder",
    "SalesOrder",
    "Shipment",
    "Supplier",
    "Product",
    "Warehouse",
  ];
  const where = {
    organizationId,
    ...(memberRole === "STAFF" ? { userId } : {}),
    ...(memberRole === "MANAGER" ? { entityType: { in: operationalTypes } } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.activityLog.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const notificationScope = (
  userId: string,
  memberRole: Role
): Prisma.NotificationWhereInput => {
  if (memberRole === "OWNER") return {};
  if (memberRole === "STAFF") return { userId };
  if (memberRole === "MANAGER") {
    return {
      OR: [
        { userId },
        {
          userId: null,
          type: { in: ["LOW_STOCK", "ORDER_UPDATE", "SHIPMENT_UPDATE"] },
        },
      ],
    };
  }
  return { OR: [{ userId: null }, { userId }] };
};

const listNotifications = async (
  organizationId: string,
  userId: string,
  memberRole: Role,
  query: Record<string, unknown>
) => {
  const { page, limit, skip } = parsePagination(query, ["createdAt"]);

  const where: Prisma.NotificationWhereInput = {
    organizationId,
    ...notificationScope(userId, memberRole),
    ...(query.unreadOnly === "true" ? { isRead: false } : {}),
  };

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({
      where: {
        organizationId,
        ...notificationScope(userId, memberRole),
        isRead: false,
      },
    }),
  ]);

  return { items, unreadCount, meta: buildPaginationMeta(page, limit, total) };
};

const markNotificationRead = async (
  organizationId: string,
  userId: string,
  id: string,
  memberRole: Role
) => {
  const existing = await prisma.notification.findFirst({
    where: {
      id,
      organizationId,
      ...notificationScope(userId, memberRole),
    },
  });
  if (!existing) throw new AppError(404, "Notification not found");

  return prisma.notification.update({
    where: { id },
    data: { isRead: true },
  });
};

const markAllNotificationsRead = async (
  organizationId: string,
  userId: string,
  memberRole: Role
) => {
  return prisma.notification.updateMany({
    where: {
      organizationId,
      ...notificationScope(userId, memberRole),
      isRead: false,
    },
    data: { isRead: true },
  });
};

export const analyticsService = {
  getDashboardData,
  listActivityLogs,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
