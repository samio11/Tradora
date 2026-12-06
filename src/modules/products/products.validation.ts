import { z } from "zod";

const imageUrlsSchema = z.preprocess((value) => {
  if (typeof value !== "string") return value;

  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [value];
  } catch {
    return [value];
  }
}, z.array(z.string().url()).optional());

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
    images: imageUrlsSchema,
  }),
});

export const updateProductSchema = z.object({
  body: createProductSchema.shape.body.partial(),
});
