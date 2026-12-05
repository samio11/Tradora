import { z } from "zod";

export const aiChatSchema = z.object({
  body: z.object({
    question: z.string().trim().min(2, "Question is required").max(2000),
    conversationId: z.string().trim().optional(),
    stream: z.boolean().optional(),
  }),
});

export const uploadDocumentSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(200).optional(),
  }),
});
