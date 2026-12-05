import { z } from "zod";

export const createProductSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(160),
    sku: z.string().trim().min(2).max(80),
    barcode: z.string().trim().max(80).optional().nullable(),
    categoryId: z.string().trim().optional().nullable(),
    description: z.string().trim().max(2000).optional().nullable(),
    unit: z.string().trim().min(1).max(30).default("pcs"),
    costPrice: z.coerce.number().min(0),
    sellingPrice: z.coerce.number().min(0),
    minStockLevel: z.coerce.number().int().min(0).default(10),
    status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
    images: z.array(z.string().url()).optional(),
  }),
});

export const updateProductSchema = z.object({
  body: createProductSchema.shape.body.partial(),
});
