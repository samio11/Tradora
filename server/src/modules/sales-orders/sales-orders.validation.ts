import { z } from "zod";

export const createSalesOrderSchema = z.object({
  body: z.object({
    customerId: z.string().trim().min(1),
    warehouseId: z.string().trim().min(1),
    status: z.enum(["DRAFT"]).optional(),
    assignedToId: z.string().trim().min(1).optional().nullable(),
    discountAmount: z.coerce.number().min(0).optional(),
    taxRate: z.coerce.number().min(0).max(100).optional(),
    shippingCost: z.coerce.number().min(0).optional(),
    paidAmount: z.coerce.number().min(0).optional(),
    paymentMethod: z
      .enum(["BKASH", "NAGAD", "STRIPE", "BANK_TRANSFER", "CARD", "CASH", "OTHER"])
      .optional(),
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

export const updateSalesOrderSchema = z.object({
  body: z.object({
    status: z
      .enum(["DRAFT", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"])
      .optional(),
    paymentAmount: z.coerce.number().positive().optional(),
    paymentMethod: z
      .enum(["BKASH", "NAGAD", "STRIPE", "BANK_TRANSFER", "CARD", "CASH", "OTHER"])
      .optional(),
    notes: z.string().trim().max(1000).optional().nullable(),
    assignedToId: z.string().trim().min(1).optional().nullable(),
  }),
});
