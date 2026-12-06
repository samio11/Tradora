import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { procurementController } from "./procurement.controller.js";
import { generateProcurementPOSchema } from "./procurement.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.get(
  "/reorder-suggestions",
  requirePermission("order:read"),
  procurementController.reorderSuggestions
);
router.get(
  "/supplier-performance",
  requirePermission("supplier:read"),
  procurementController.supplierPerformance
);
router.post(
  "/generate-po",
  requirePermission("order:write"),
  validateRequest(generateProcurementPOSchema),
  procurementController.generatePO
);

export const procurementRoutes = router;
