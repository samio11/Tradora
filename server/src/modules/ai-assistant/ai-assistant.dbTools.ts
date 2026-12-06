import { Prisma, Role } from "@prisma/client";
import Decimal from "decimal.js";
import prisma from "../../app/config/prisma.js";
import { ROLE_PERMISSIONS } from "../../shared/constants/rbac.js";
import { toFixedMoney } from "../../shared/helpers/decimal.helper.js";
import { inventoryService } from "../inventory/inventory.service.js";
import { procurementService } from "../procurement/procurement.service.js";

export type QueryIntent =
  | "LOW_STOCK"
  | "SUPPLIERS"
  | "PURCHASE_ORDERS"
  | "SALES"
  | "EXPENSES"
  | "TOP_PRODUCTS"
  | "WAREHOUSES"
  | "SHIPMENTS"
  | "PERFORMANCE_SUMMARY"
  | "DOCUMENTS_ONLY";

export const classifyQuestion = (question: string): QueryIntent[] => {
  const q = question.toLowerCase();
  const intents: Set<QueryIntent> = new Set();

  if (/(low stock|reorder|running low|out of stock|shortage|restock)/i.test(q)) {
    intents.add("LOW_STOCK");
  }
  if (/(supplier|vendor|purchasing history|best supplier)/i.test(q)) {
    intents.add("SUPPLIERS");
  }
  if (/(purchase order|\bpo\b|pending order|procurement)/i.test(q)) {
    intents.add("PURCHASE_ORDERS");
  }
  if (/(sales|revenue|sold|compare.*month|customer order)/i.test(q)) {
    intents.add("SALES");
  }
  if (/(expense|spending|cost|cash flow|transaction|profit)/i.test(q)) {
    intents.add("EXPENSES");
  }
  if (/(top selling|best selling|most sold|popular product)/i.test(q)) {
    intents.add("TOP_PRODUCTS");
  }
  if (/(warehouse|highest inventory|storage|stock distribution)/i.test(q)) {
    intents.add("WAREHOUSES");
  }
  if (/(shipment|delivery|delayed|transit|carrier|tracking)/i.test(q)) {
    intents.add("SHIPMENTS");
  }
  if (/(summarize|performance|overview|kpi|report|business)/i.test(q)) {
    intents.add("PERFORMANCE_SUMMARY");
  }

  if (intents.size === 0) {
    intents.add("DOCUMENTS_ONLY");
  }

  return Array.from(intents);
};

export interface DBToolResult {
  toolName: string;
  summary: unknown;
}

/**
 * Controlled, parameterized, strictly org-scoped Prisma read tools.
 * Never executes LLM-generated queries and respects RBAC permissions.
 */
export const runControlledDatabaseTools = async (
  organizationId: string,
  currency: string,
  memberRole: Role,
  userId: string,
  intents: QueryIntent[]
): Promise<DBToolResult[]> => {
  const permissions = ROLE_PERMISSIONS[memberRole];
  const results: DBToolResult[] = [];
  const now = new Date();
  const startOfThisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const startOfLastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));

  for (const intent of intents) {
    if (intent === "LOW_STOCK" && permissions.has("inventory:read")) {
      if (memberRole === "STAFF") {
        const assignedInventory = await prisma.inventory.findMany({
          where: {
            organizationId,
            warehouse: { assignedToId: userId, deletedAt: null },
            product: { deletedAt: null },
          },
          select: {
            quantity: true,
            product: { select: { name: true, sku: true, unit: true, minStockLevel: true } },
            warehouse: { select: { name: true } },
          },
        });
        const items = assignedInventory
          .filter((entry) => entry.quantity <= entry.product.minStockLevel)
          .map((entry) => ({
            product: entry.product.name,
            sku: entry.product.sku,
            warehouse: entry.warehouse.name,
            quantity: entry.quantity,
            minimum: entry.product.minStockLevel,
            unit: entry.product.unit,
          }));
        results.push({
          toolName: "Assigned Warehouse Low Stock",
          summary: { count: items.length, items },
        });
        continue;
      }
      const suggestions = await procurementService.getReorderSuggestions(organizationId);
      results.push({
        toolName: "Low Stock & Reorder Suggestions",
        summary: {
          currency,
          lowStockCount: suggestions.length,
          items: suggestions.slice(0, 15),
        },
      });
    }

    if (intent === "SUPPLIERS" && permissions.has("supplier:read")) {
      if (memberRole === "STAFF") {
        const assignedOrders = await prisma.purchaseOrder.findMany({
          where: { organizationId, assignedToId: userId, deletedAt: null },
          distinct: ["supplierId"],
          select: { supplier: { select: { name: true, company: true, email: true, phone: true } } },
        });
        results.push({
          toolName: "Suppliers on Assigned Purchase Orders",
          summary: assignedOrders.map((order) => order.supplier),
        });
        continue;
      }
      const perf = await procurementService.getSupplierPerformance(organizationId);
      results.push({
        toolName: "Supplier Purchasing Performance",
        summary: { currency, suppliers: perf.slice(0, 10) },
      });
    }

    if (intent === "PURCHASE_ORDERS" && permissions.has("order:read")) {
      const assignedScope = memberRole === "STAFF" ? { assignedToId: userId } : {};
      const [pendingCount, byStatus, recentPending] = await Promise.all([
        prisma.purchaseOrder.count({
          where: {
            organizationId,
            deletedAt: null,
            ...assignedScope,
            status: { in: ["PENDING", "APPROVED", "ORDERED", "PARTIALLY_RECEIVED"] },
          },
        }),
        prisma.purchaseOrder.groupBy({
          by: ["status"],
          where: { organizationId, deletedAt: null, ...assignedScope },
          _count: { id: true },
        }),
        prisma.purchaseOrder.findMany({
          where: {
            organizationId,
            deletedAt: null,
            ...assignedScope,
            status: { in: ["PENDING", "APPROVED", "ORDERED", "PARTIALLY_RECEIVED"] },
          },
          orderBy: { orderDate: "desc" },
          take: 10,
          select: {
            orderNumber: true,
            status: true,
            ...(memberRole === "STAFF" ? {} : { grandTotal: true }),
            expectedDate: true,
            supplier: { select: { name: true } },
          },
        }),
      ]);

      results.push({
        toolName: "Purchase Orders Status",
        summary: {
          currency,
          activePendingCount: pendingCount,
          statusBreakdown: byStatus.map((b) => ({ status: b.status, count: b._count.id })),
          recentActiveOrders: recentPending,
        },
      });
    }

    if (intent === "SALES" && permissions.has("order:read")) {
      if (permissions.has("analytics:financial")) {
        const [thisMonthOrders, lastMonthOrders] = await Promise.all([
          prisma.salesOrder.findMany({
            where: {
              organizationId,
              deletedAt: null,
              status: { not: "CANCELLED" },
              orderDate: { gte: startOfThisMonth },
            },
            select: { grandTotal: true },
          }),
          prisma.salesOrder.findMany({
            where: {
              organizationId,
              deletedAt: null,
              status: { not: "CANCELLED" },
              orderDate: { gte: startOfLastMonth, lt: startOfThisMonth },
            },
            select: { grandTotal: true },
          }),
        ]);
        const sum = (orders: Array<{ grandTotal: Prisma.Decimal }>) =>
          orders.reduce((acc, order) => acc.plus(order.grandTotal.toString()), new Decimal(0));
        results.push({
          toolName: "Sales Comparison (This Month vs Last Month)",
          summary: {
            currency,
            thisMonth: { orderCount: thisMonthOrders.length, totalSales: toFixedMoney(sum(thisMonthOrders)) },
            lastMonth: { orderCount: lastMonthOrders.length, totalSales: toFixedMoney(sum(lastMonthOrders)) },
          },
        });
      } else {
        const assignedScope = memberRole === "STAFF" ? { assignedToId: userId } : {};
        const orders = await prisma.salesOrder.groupBy({
          by: ["status"],
          where: { organizationId, deletedAt: null, ...assignedScope },
          _count: { id: true },
        });
        results.push({
          toolName: "Operational Sales Order Status",
          summary: { statuses: orders.map((order) => ({ status: order.status, count: order._count.id })) },
        });
      }
    }

    if (intent === "EXPENSES" && permissions.has("transaction:read")) {
      const txs = await prisma.transaction.findMany({
        where: {
          organizationId,
          status: "COMPLETED",
          transactionDate: { gte: startOfThisMonth },
        },
      });

      let income = new Decimal(0);
      let expense = new Decimal(0);
      const expenseByCategory: Record<string, Decimal> = {};

      for (const t of txs) {
        const amt = new Decimal(t.amount.toString());
        if (t.type === "INCOME") income = income.plus(amt);
        else {
          expense = expense.plus(amt);
          expenseByCategory[t.category] = (expenseByCategory[t.category] ?? new Decimal(0)).plus(amt);
        }
      }

      results.push({
        toolName: "Monthly Transactions & Expenses",
        summary: {
          currency,
          monthStart: startOfThisMonth.toISOString(),
          totalIncome: toFixedMoney(income),
          totalExpense: toFixedMoney(expense),
          netCashFlow: toFixedMoney(income.minus(expense)),
          expenseByCategory: Object.fromEntries(
            Object.entries(expenseByCategory).map(([k, v]) => [k, toFixedMoney(v)])
          ),
        },
      });
    }

    if (intent === "TOP_PRODUCTS" && permissions.has("analytics:operational")) {
      const grouped = await prisma.salesOrderItem.groupBy({
        by: ["productId"],
        where: {
          salesOrder: {
            organizationId,
            deletedAt: null,
            status: { not: "CANCELLED" },
            ...(memberRole === "STAFF" ? { assignedToId: userId } : {}),
          },
        },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 10,
      });

      const productIds = grouped.map((g) => g.productId);
      const products =
        productIds.length > 0
          ? await prisma.product.findMany({
              where: { id: { in: productIds }, organizationId },
              select: { id: true, name: true, sku: true, unit: true },
            })
          : [];
      const map = new Map(products.map((p) => [p.id, p]));

      results.push({
        toolName: "Top Selling Products",
        summary: grouped.map((g) => ({
          name: map.get(g.productId)?.name ?? "Unknown",
          sku: map.get(g.productId)?.sku ?? "",
          unitsSold: g._sum.quantity ?? 0,
        })),
      });
    }

    if (intent === "WAREHOUSES" && permissions.has("inventory:read")) {
      if (permissions.has("inventory:value")) {
        const valuation = await inventoryService.getInventoryValuation(organizationId);
        results.push({
          toolName: "Warehouse Inventory Overview",
          summary: { currency, ...valuation },
        });
      } else if (memberRole === "STAFF") {
        const inventory = await prisma.inventory.findMany({
          where: {
            organizationId,
            warehouse: { assignedToId: userId, deletedAt: null },
            product: { deletedAt: null },
          },
          select: { quantity: true, warehouse: { select: { name: true } } },
        });
        const unitsByWarehouse = new Map<string, number>();
        for (const item of inventory) {
          unitsByWarehouse.set(
            item.warehouse.name,
            (unitsByWarehouse.get(item.warehouse.name) ?? 0) + item.quantity
          );
        }
        results.push({
          toolName: "Assigned Warehouse Stock",
          summary: Array.from(unitsByWarehouse, ([warehouse, units]) => ({ warehouse, units })),
        });
      }
    }

    if (intent === "SHIPMENTS" && permissions.has("shipment:read")) {
      const assignedScope =
        memberRole === "STAFF"
          ? { OR: [{ assignedToId: userId }, { salesOrder: { assignedToId: userId } }] }
          : {};
      const delayed = await prisma.shipment.findMany({
        where: {
          organizationId,
          ...assignedScope,
          estimatedDeliveryDate: { lt: now },
          status: { notIn: ["DELIVERED", "RETURNED"] },
        },
        include: {
          salesOrder: {
            select: { orderNumber: true, customer: { select: { name: true } } },
          },
        },
        take: 15,
      });
      const activeCount = await prisma.shipment.count({
        where: {
          organizationId,
          ...assignedScope,
          status: { in: ["PENDING", "PREPARING", "IN_TRANSIT", "OUT_FOR_DELIVERY"] },
        },
      });

      results.push({
        toolName: "Delayed & Active Shipments",
        summary: {
          activeShipmentCount: activeCount,
          delayedCount: delayed.length,
          delayedShipments: delayed.map((d) => ({
            shipmentNumber: d.shipmentNumber,
            carrier: d.carrier,
            ...(memberRole === "STAFF" ? {} : { trackingNumber: d.trackingNumber }),
            status: d.status,
            estimatedDeliveryDate: d.estimatedDeliveryDate,
            orderNumber: d.salesOrder.orderNumber,
            customer: d.salesOrder.customer.name,
          })),
        },
      });
    }

    if (intent === "PERFORMANCE_SUMMARY" && permissions.has("analytics:financial")) {
      const [
        productsCount,
        suppliersCount,
        customersCount,
        poCount,
        soCount,
        alerts,
        monthTx,
        monthSales,
        monthPurchases,
      ] = await Promise.all([
        prisma.product.count({ where: { organizationId, deletedAt: null } }),
        prisma.supplier.count({ where: { organizationId, deletedAt: null } }),
        prisma.customer.count({ where: { organizationId, deletedAt: null } }),
        prisma.purchaseOrder.count({ where: { organizationId, deletedAt: null } }),
        prisma.salesOrder.count({ where: { organizationId, deletedAt: null } }),
        inventoryService.getLowStockAlerts(organizationId),
        prisma.transaction.findMany({
          where: {
            organizationId,
            status: "COMPLETED",
            transactionDate: { gte: startOfThisMonth },
          },
          select: { type: true, amount: true },
        }),
        prisma.salesOrder.findMany({
          where: {
            organizationId,
            deletedAt: null,
            status: { not: "CANCELLED" },
            orderDate: { gte: startOfThisMonth },
          },
          select: { grandTotal: true },
        }),
        prisma.purchaseOrder.findMany({
          where: {
            organizationId,
            deletedAt: null,
            status: { not: "CANCELLED" },
            orderDate: { gte: startOfThisMonth },
          },
          select: { grandTotal: true },
        }),
      ]);

      let monthlyIncome = new Decimal(0);
      let monthlyExpenses = new Decimal(0);
      for (const tx of monthTx) {
        if (tx.type === "INCOME") monthlyIncome = monthlyIncome.plus(tx.amount.toString());
        else monthlyExpenses = monthlyExpenses.plus(tx.amount.toString());
      }

      const monthlySalesTotal = monthSales.reduce(
        (acc, o) => acc.plus(o.grandTotal.toString()),
        new Decimal(0)
      );
      const monthlyPurchasesTotal = monthPurchases.reduce(
        (acc, o) => acc.plus(o.grandTotal.toString()),
        new Decimal(0)
      );

      results.push({
        toolName: "Monthly Business Performance Snapshot",
        summary: {
          currency,
          monthStart: startOfThisMonth.toISOString(),
          productsCount,
          suppliersCount,
          customersCount,
          purchaseOrdersCount: poCount,
          salesOrdersCount: soCount,
          lowStockAlertsCount: alerts.length,
          monthlyRevenue: toFixedMoney(monthlyIncome),
          monthlyExpenses: toFixedMoney(monthlyExpenses),
          monthlyNetCashFlow: toFixedMoney(monthlyIncome.minus(monthlyExpenses)),
          monthlySalesOrdersCount: monthSales.length,
          monthlySalesTotal: toFixedMoney(monthlySalesTotal),
          monthlyPurchaseOrdersCount: monthPurchases.length,
          monthlyPurchasesTotal: toFixedMoney(monthlyPurchasesTotal),
        },
      });
    }
  }

  return results;
};
