import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { aiRateLimiter } from "../../app/middlewares/rateLimiter.js";
import { uploadDocument } from "../../app/middlewares/upload.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { aiAssistantController } from "./ai-assistant.controller.js";
import { aiChatSchema, uploadDocumentSchema } from "./ai-assistant.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/chat",
  requirePermission("ai:chat"),
  aiRateLimiter,
  validateRequest(aiChatSchema),
  aiAssistantController.chat
);
router.get("/conversations", requirePermission("ai:chat"), aiAssistantController.listConversations);
router.get(
  "/conversations/:id",
  requirePermission("ai:chat"),
  aiAssistantController.getConversation
);
router.delete(
  "/conversations/:id",
  requirePermission("ai:chat"),
  aiAssistantController.deleteConversation
);

router.post(
  "/documents",
  requirePermission("ai:documents_write"),
  uploadDocument.single("file"),
  validateRequest(uploadDocumentSchema),
  aiAssistantController.uploadDocument
);
router.get("/documents", requirePermission("document:read"), aiAssistantController.listDocuments);
router.post(
  "/documents/:id/reprocess",
  requirePermission("ai:documents_write"),
  aiAssistantController.reprocessDocument
);
router.delete(
  "/documents/:id",
  requirePermission("ai:documents_delete"),
  aiAssistantController.deleteDocument
);

export const aiAssistantRoutes = router;
