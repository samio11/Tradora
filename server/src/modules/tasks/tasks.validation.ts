import { z } from "zod";

export const createTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(1000).optional().nullable(),
    assignedToId: z.string().trim().min(1),
    dueDate: z.string().datetime().optional().nullable(),
  }),
});

export const updateTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(1000).optional().nullable(),
    status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
    assignedToId: z.string().trim().min(1).optional(),
    dueDate: z.string().datetime().optional().nullable(),
  }),
});
