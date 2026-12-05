import Decimal from "decimal.js";
import prisma from "../../app/config/prisma";
import { AppError } from "../../app/errors/AppError";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination";
import { getOrgCache, setOrgCache } from "../../integrations/redis/redis.service";
import { mulMoney, toFixedMoney } from "../../shared/helpers/decimal.helper";
import { inventoryService } from "../inventory/inventory.service";

const monthKey = (date: Date) =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;

const getDashboardData = async (
  organizationId: string,
  query: Record<string, unknown>
) => {
  const startDateStr = typeof query.startDate === "string" ? query.startDate : "";
  const endDateStr = typeof query.endDate === "string" ? query.endDate : "";
  const cacheSuffix = `dashboard:${startDateStr || "default"}:${endDateStr || "default"}`;

  const cached = await getOrgCache<Record<string, unknown>>(
    organizationId,
    "analytics",
    cacheSuffix
  );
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
    totalPurchaseOrders,
    totalSalesOrders,
    pendingShipments,
    inventories,
    transactionsInPeriod,
    transactions6m,
    purchaseOrders6m,
    salesOrders6m,
    recentPurchaseOrders,
    recentSalesOrders,
    recentActivities,
    upcomingDeliveries,
    topSellingRaw,
    lowStockProducts,
  ] = await Promise.all([
    prisma.product.count({ where: { organizationId, deletedAt: null } }),
    prisma.supplier.count({ where: { organizationId, deletedAt: null } }),
    prisma.customer.count({ where: { organizationId, deletedAt: null } }),
    prisma.purchaseOrder.count({ where: { organizationId, deletedAt: null } }),
    prisma.salesOrder.count({ where: { organizationId, deletedAt: null } }),
    prisma.shipment.count({
      where: {
        organizationId,
        status: { in: ["PENDING", "PREPARING", "IN_TRANSIT", "OUT_FOR_DELIVERY"] },
      },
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
      where: {
        organizationId,
        status: "COMPLETED",
        transactionDate: { gte: sixMonthsAgo },
      },
    }),
    prisma.purchaseOrder.findMany({
      where: { organizationId, deletedAt: null, orderDate: { gte: sixMonthsAgo } },
      select: { status: true, grandTotal: true, orderDate: true },
    }),
    prisma.salesOrder.findMany({
      where: { organizationId, deletedAt: null, orderDate: { gte: sixMonthsAgo } },
      select: { status: true, grandTotal: true, orderDate: true },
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
    prisma.activityLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.shipment.findMany({
      where: {
        organizationId,
        status: { in: ["PENDING", "PREPARING", "IN_TRANSIT", "OUT_FOR_DELIVERY"] },
      },
      orderBy: { estimatedDeliveryDate: "asc" },
      take: 5,
      include: {
        salesOrder: {
          select: {
            orderNumber: true,
            customer: { select: { name: true } },
          },
        },
      },
    }),
    prisma.salesOrderItem.groupBy({
      by: ["productId"],
      where: {
        salesOrder: { organizationId, deletedAt: null, status: { not: "CANCELLED" } },
      },
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    inventoryService.getLowStockAlerts(organizationId),
  ]);

  let totalInventoryValue = new Decimal(0);
  const warehouseSummary = new Map<string, { warehouse: string; units: number; value: Decimal }>();

  for (const inv of inventories) {
    const val = mulMoney(inv.quantity, inv.product.costPrice);
    totalInventoryValue = totalInventoryValue.plus(val);
    const prev = warehouseSummary.get(inv.warehouseId) ?? {
      warehouse: inv.warehouse.name,
      units: 0,
      value: new Decimal(0),
    };
    prev.units += inv.quantity;
    prev.value = prev.value.plus(val);
    warehouseSummary.set(inv.warehouseId, prev);
  }

  let monthlyRevenue = new Decimal(0);
  let monthlyExpenses = new Decimal(0);
  for (const tx of transactionsInPeriod) {
    const amt = new Decimal(tx.amount.toString());
    if (tx.type === "INCOME") monthlyRevenue = monthlyRevenue.plus(amt);
    else monthlyExpenses = monthlyExpenses.plus(amt);
  }

  // Monthly Revenue vs Expenses chart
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

  // Purchase vs Sales chart + Order Status Distribution
  const poVsSoMap = new Map<string, { month: string; purchases: Decimal; sales: Decimal }>();
  const poStatusDist: Record<string, number> = {};
  const soStatusDist: Record<string, number> = {};

  for (const po of purchaseOrders6m) {
    poStatusDist[po.status] = (poStatusDist[po.status] ?? 0) + 1;
    const key = monthKey(po.orderDate);
    const entry = poVsSoMap.get(key) ?? {
      month: key,
      purchases: new Decimal(0),
      sales: new Decimal(0),
    };
    entry.purchases = entry.purchases.plus(po.grandTotal.toString());
    poVsSoMap.set(key, entry);
  }

  for (const so of salesOrders6m) {
    soStatusDist[so.status] = (soStatusDist[so.status] ?? 0) + 1;
    const key = monthKey(so.orderDate);
    const entry = poVsSoMap.get(key) ?? {
      month: key,
      purchases: new Decimal(0),
      sales: new Decimal(0),
    };
    entry.sales = entry.sales.plus(so.grandTotal.toString());
    poVsSoMap.set(key, entry);
  }

  // Resolve top selling product names
  const topProductIds = topSellingRaw.map((t) => t.productId);
  const topProductsMeta =
    topProductIds.length > 0
      ? await prisma.product.findMany({
          where: { id: { in: topProductIds }, organizationId },
          select: { id: true, name: true, sku: true, unit: true },
        })
      : [];
  const productLookup = new Map(topProductsMeta.map((p) => [p.id, p]));

  const topSellingProducts = topSellingRaw.map((t) => ({
    productId: t.productId,
    name: productLookup.get(t.productId)?.name ?? "Unknown",
    sku: productLookup.get(t.productId)?.sku ?? "",
    quantitySold: t._sum.quantity ?? 0,
    totalRevenue: toFixedMoney(t._sum.totalPrice ?? 0),
  }));

  const payload = {
    kpis: {
      totalProducts,
      totalSuppliers,
      totalCustomers,
      totalInventoryValue: toFixedMoney(totalInventoryValue),
      totalPurchaseOrders,
      totalSalesOrders,
      pendingShipments,
      monthlyRevenue: toFixedMoney(monthlyRevenue),
      monthlyExpenses: toFixedMoney(monthlyExpenses),
      lowStockProducts: lowStockProducts.length,
    },
    charts: {
      monthlyRevenueVsExpenses: Array.from(revExpMap.values())
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((r) => ({
          month: r.month,
          revenue: Number(toFixedMoney(r.revenue)),
          expenses: Number(toFixedMoney(r.expenses)),
        })),
      purchaseVsSales: Array.from(poVsSoMap.values())
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((r) => ({
          month: r.month,
          purchases: Number(toFixedMoney(r.purchases)),
          sales: Number(toFixedMoney(r.sales)),
        })),
      inventoryOverview: Array.from(warehouseSummary.values()).map((w) => ({
        warehouse: w.warehouse,
        units: w.units,
        value: Number(toFixedMoney(w.value)),
      })),
      orderStatusDistribution: {
        purchaseOrders: poStatusDist,
        salesOrders: soStatusDist,
      },
    },
    recentOrders: {
      purchaseOrders: recentPurchaseOrders,
      salesOrders: recentSalesOrders,
    },
    recentActivities,
    lowStockAlerts: lowStockProducts.slice(0, 10),
    topSellingProducts,
    upcomingDeliveries,
  };

  await setOrgCache(organizationId, "analytics", payload, 60, cacheSuffix);
  return payload;
};

const listActivityLogs = async (organizationId: string, query: Record<string, unknown>) => {
  const { page, limit, skip } = parsePagination(query, ["createdAt"]);

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where: { organizationId },
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.activityLog.count({ where: { organizationId } }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const listNotifications = async (organizationId: string, userId: string, query: Record<string, unknown>) => {
  const { page, limit, skip } = parsePagination(query, ["createdAt"]);

  const where = {
    organizationId,
    OR: [{ userId: null }, { userId }],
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
      where: { organizationId, OR: [{ userId: null }, { userId }], isRead: false },
    }),
  ]);

  return { items, unreadCount, meta: buildPaginationMeta(page, limit, total) };
};

const markNotificationRead = async (organizationId: string, id: string) => {
  const existing = await prisma.notification.findFirst({
    where: { id, organizationId },
  });
  if (!existing) throw new AppError(404, "Notification not found");

  return prisma.notification.update({
    where: { id },
    data: { isRead: true },
  });
};

const markAllNotificationsRead = async (organizationId: string, userId: string) => {
  return prisma.notification.updateMany({
    where: { organizationId, OR: [{ userId: null }, { userId }], isRead: false },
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
