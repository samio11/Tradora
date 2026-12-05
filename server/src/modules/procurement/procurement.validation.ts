import { z } from "zod";

export const generateProcurementPOSchema = z.object({
  body: z.object({
    supplierId: z.string().trim().min(1),
    warehouseId: z.string().trim().min(1),
    productIds: z.array(z.string().trim().min(1)).min(1),
    notes: z.string().trim().max(500).optional(),
  }),
});
