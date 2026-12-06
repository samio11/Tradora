import { Currency } from "@prisma/client";
import Decimal from "decimal.js";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { mulMoney, toFixedMoney } from "../../shared/helpers/decimal.helper.js";
import { purchaseOrdersService } from "../purchase-orders/purchase-orders.service.js";

const getReorderSuggestions = async (organizationId: string) => {
  const products = await prisma.product.findMany({
    where: { organizationId, deletedAt: null, status: "ACTIVE" },
    include: {
      category: { select: { id: true, name: true } },
      inventories: {
        select: { quantity: true, warehouseId: true },
      },
      purchaseOrderItems: {
        orderBy: { purchaseOrder: { orderDate: "desc" } },
        take: 1,
        include: {
          purchaseOrder: {
            select: {
              supplierId: true,
              supplier: { select: { id: true, name: true, company: true, country: true } },
            },
          },
        },
      },
    },
  });

  return products
    .map((p) => {
      const currentStock = p.inventories.reduce((sum, i) => sum + i.quantity, 0);
      if (currentStock > p.minStockLevel) return null;

      const targetStock = Math.max(p.minStockLevel * 2, p.minStockLevel + 10);
      const suggestedQuantity = Math.max(1, targetStock - currentStock);
      const estimatedCost = toFixedMoney(mulMoney(suggestedQuantity, p.costPrice));
      const lastSupplier = p.purchaseOrderItems[0]?.purchaseOrder?.supplier ?? null;

      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        unit: p.unit,
        category: p.category?.name ?? null,
        currentStock,
        minStockLevel: p.minStockLevel,
        suggestedQuantity,
        unitCostPrice: toFixedMoney(p.costPrice),
        estimatedCost,
        preferredSupplier: lastSupplier,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
};

const getSupplierPerformance = async (organizationId: string) => {
  const suppliers = await prisma.supplier.findMany({
    where: { organizationId, deletedAt: null },
    include: {
      purchaseOrders: {
        where: { deletedAt: null, status: { not: "CANCELLED" } },
        select: { id: true, status: true, grandTotal: true, orderDate: true },
      },
    },
  });

  return suppliers
    .map((s) => {
      let totalSpend = new Decimal(0);
      let receivedCount = 0;

      for (const po of s.purchaseOrders) {
        totalSpend = totalSpend.plus(new Decimal(po.grandTotal.toString()));
        if (po.status === "RECEIVED") receivedCount += 1;
      }

      const totalOrders = s.purchaseOrders.length;
      const completionRate =
        totalOrders > 0 ? Math.round((receivedCount / totalOrders) * 100) : 0;

      return {
        supplierId: s.id,
        name: s.name,
        company: s.company,
        country: s.country,
        status: s.status,
        totalOrders,
        receivedOrders: receivedCount,
        completionRate,
        totalSpend: toFixedMoney(totalSpend),
      };
    })
    .sort((a, b) => Number(b.totalSpend) - Number(a.totalSpend));
};

const generateDraftPurchaseOrder = async (
  organizationId: string,
  userId: string,
  currency: Currency,
  defaultTaxRate: string,
  payload: {
    supplierId: string;
    warehouseId: string;
    productIds: string[];
    notes?: string;
  }
) => {
  const products = await prisma.product.findMany({
    where: {
      id: { in: payload.productIds },
      organizationId,
      deletedAt: null,
    },
    include: { inventories: { select: { quantity: true } } },
  });

  if (products.length === 0) {
    throw new AppError(404, "No valid products found for purchase order generation");
  }

  const items = products.map((p) => {
    const currentStock = p.inventories.reduce((sum, i) => sum + i.quantity, 0);
    const targetStock = Math.max(p.minStockLevel * 2, p.minStockLevel + 10);
    const quantity = Math.max(1, targetStock - currentStock);
    return {
      productId: p.id,
      quantity,
      unitPrice: Number(p.costPrice.toString()),
    };
  });

  return purchaseOrdersService.createPurchaseOrder(
    organizationId,
    userId,
    currency,
    defaultTaxRate,
    {
      supplierId: payload.supplierId,
      warehouseId: payload.warehouseId,
      status: "DRAFT",
      notes: payload.notes ?? "Generated from procurement reorder recommendations",
      items,
    }
  );
};

export const procurementService = {
  getReorderSuggestions,
  getSupplierPerformance,
  generateDraftPurchaseOrder,
};
