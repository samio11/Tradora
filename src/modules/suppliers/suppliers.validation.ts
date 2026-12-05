import { z } from "zod";

export const createSupplierSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    company: z.string().trim().max(120).optional(),
    email: z.string().trim().email().optional().or(z.literal("")),
    phone: z.string().trim().max(30).optional(),
    country: z.string().trim().min(2).max(60).default("Bangladesh"),
    address: z.string().trim().max(255).optional(),
    city: z.string().trim().max(80).optional(),
    state: z.string().trim().max(80).optional(),
    zipCode: z.string().trim().max(20).optional(),
    contactPerson: z.string().trim().max(120).optional(),
    registrationNumber: z.string().trim().max(80).optional(),
    paymentTerms: z.string().trim().max(120).optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
});

export const updateSupplierSchema = z.object({
  body: createSupplierSchema.shape.body.partial(),
});
