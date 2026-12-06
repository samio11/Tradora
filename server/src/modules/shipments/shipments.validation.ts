import { z } from "zod";

export const createShipmentSchema = z.object({
  body: z.object({
    salesOrderId: z.string().trim().min(1),
    warehouseId: z.string().trim().min(1),
    carrier: z.string().trim().min(2).max(120),
    trackingNumber: z.string().trim().max(120).optional().nullable(),
    shippingCost: z.coerce.number().min(0).default(0),
    estimatedDeliveryDate: z.string().datetime().optional().nullable(),
    notes: z.string().trim().max(500).optional(),
    assignedToId: z.string().trim().min(1).optional().nullable(),
  }),
});

export const updateShipmentSchema = z.object({
  body: z.object({
    status: z
      .enum([
        "PENDING",
        "PREPARING",
        "IN_TRANSIT",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "FAILED",
        "RETURNED",
      ])
      .optional(),
    carrier: z.string().trim().min(2).max(120).optional(),
    trackingNumber: z.string().trim().max(120).optional().nullable(),
    location: z.string().trim().max(160).optional(),
    note: z.string().trim().max(500).optional(),
    estimatedDeliveryDate: z.string().datetime().optional().nullable(),
    actualDeliveryDate: z.string().datetime().optional().nullable(),
    assignedToId: z.string().trim().min(1).optional().nullable(),
  }),
});
