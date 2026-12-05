import { z } from "zod";

export const adjustStockSchema = z.object({
  body: z.object({
    productId: z.string().trim().min(1),
    warehouseId: z.string().trim().min(1),
    type: z.enum(["STOCK_IN", "STOCK_OUT", "ADJUSTMENT"]),
    quantity: z.coerce.number().int().refine((v) => v !== 0, "Quantity cannot be zero"),
    reason: z.string().trim().max(500).optional(),
  }),
});

export const transferStockSchema = z.object({
  body: z
    .object({
      productId: z.string().trim().min(1),
      fromWarehouseId: z.string().trim().min(1),
      toWarehouseId: z.string().trim().min(1),
      quantity: z.coerce.number().int().positive("Transfer quantity must be positive"),
      reason: z.string().trim().max(500).optional(),
    })
    .refine((data) => data.fromWarehouseId !== data.toWarehouseId, {
      message: "Source and destination warehouses must be different",
      path: ["toWarehouseId"],
    }),
});
