import { z } from "zod";

export const createPurchaseOrderSchema = z.object({
  body: z.object({
    supplierId: z.string().trim().min(1),
    warehouseId: z.string().trim().min(1),
    status: z.enum(["DRAFT", "PENDING"]).optional(),
    assignedToId: z.string().trim().min(1).optional().nullable(),
    taxRate: z.coerce.number().min(0).max(100).optional(),
    shippingCost: z.coerce.number().min(0).optional(),
    expectedDate: z.string().datetime().optional().nullable(),
    notes: z.string().trim().max(1000).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1),
          quantity: z.coerce.number().int().positive(),
          unitPrice: z.coerce.number().min(0),
        })
      )
      .min(1, "At least one item is required"),
  }),
});

export const updatePurchaseOrderSchema = z.object({
  body: z.object({
    status: z
      .enum([
        "DRAFT",
        "PENDING",
        "APPROVED",
        "ORDERED",
        "CANCELLED",
      ])
      .optional(),
    expectedDate: z.string().datetime().optional().nullable(),
    notes: z.string().trim().max(1000).optional().nullable(),
    assignedToId: z.string().trim().min(1).optional().nullable(),
  }),
});

export const receivePurchaseOrderSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          itemId: z.string().trim().min(1),
          quantityReceived: z.coerce.number().int().positive(),
        })
      )
      .min(1, "At least one item to receive is required"),
    recordExpense: z.boolean().optional(),
    paymentMethod: z
      .enum(["BKASH", "NAGAD", "STRIPE", "BANK_TRANSFER", "CARD", "CASH", "OTHER"])
      .optional(),
    notes: z.string().trim().max(500).optional(),
  }),
});
