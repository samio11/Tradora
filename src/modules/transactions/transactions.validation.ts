import { z } from "zod";

export const createTransactionSchema = z.object({
  body: z.object({
    type: z.enum(["INCOME", "EXPENSE"]),
    category: z.string().trim().min(2).max(80),
    amount: z.coerce.number().positive("Amount must be positive"),
    paymentMethod: z
      .enum(["BKASH", "NAGAD", "STRIPE", "BANK_TRANSFER", "CARD", "CASH", "OTHER"])
      .default("BANK_TRANSFER"),
    status: z.enum(["PENDING", "COMPLETED", "FAILED", "CANCELLED"]).default("COMPLETED"),
    purchaseOrderId: z.string().trim().optional().nullable(),
    salesOrderId: z.string().trim().optional().nullable(),
    reference: z.string().trim().max(120).optional().nullable(),
    description: z.string().trim().max(500).optional().nullable(),
    transactionDate: z.string().datetime().optional(),
  }),
});

export const updateTransactionSchema = z.object({
  body: z.object({
    status: z.enum(["PENDING", "COMPLETED", "FAILED", "CANCELLED"]).optional(),
    reference: z.string().trim().max(120).optional().nullable(),
    description: z.string().trim().max(500).optional().nullable(),
  }),
});
