import { z } from "zod";

export const createOrganizationSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, "Organization name must be at least 2 characters").max(120),
    businessType: z.string().trim().min(2).max(80),
    country: z.string().trim().min(2).max(60).default("Bangladesh"),
    address: z.string().trim().max(255).optional(),
    city: z.string().trim().max(80).optional(),
    state: z.string().trim().max(80).optional(),
    zipCode: z.string().trim().max(20).optional(),
    phone: z.string().trim().max(30).optional(),
    email: z.string().trim().email().optional().or(z.literal("")),
    currency: z.enum(["BDT", "USD"]).optional(),
    timezone: z.string().trim().max(80).optional(),
    defaultTaxRate: z.coerce.number().min(0).max(100).optional(),
    allowNegativeStock: z.boolean().optional(),
  }),
});

export const updateOrganizationSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    businessType: z.string().trim().min(2).max(80).optional(),
    country: z.string().trim().min(2).max(60).optional(),
    address: z.string().trim().max(255).optional().nullable(),
    city: z.string().trim().max(80).optional().nullable(),
    state: z.string().trim().max(80).optional().nullable(),
    zipCode: z.string().trim().max(20).optional().nullable(),
    phone: z.string().trim().max(30).optional().nullable(),
    email: z.string().trim().email().optional().nullable().or(z.literal("")),
    currency: z.enum(["BDT", "USD"]).optional(),
    timezone: z.string().trim().max(80).optional(),
    defaultTaxRate: z.coerce.number().min(0).max(100).optional(),
    allowNegativeStock: z.boolean().optional(),
  }),
});
