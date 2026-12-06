import { z } from "zod";

export const createWarehouseSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().min(2).max(30).toUpperCase(),
    location: z.string().trim().max(160).optional(),
    address: z.string().trim().max(255).optional(),
    city: z.string().trim().max(80).optional(),
    country: z.string().trim().min(2).max(60).default("Bangladesh"),
    managerName: z.string().trim().max(120).optional(),
    managerPhone: z.string().trim().max(30).optional(),
    assignedToId: z.string().trim().min(1).optional().nullable(),
    capacity: z.coerce.number().int().positive().optional().nullable(),
    isActive: z.boolean().optional(),
  }),
});

export const updateWarehouseSchema = z.object({
  body: createWarehouseSchema.shape.body.partial(),
});
