import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { inventoryController } from "./inventory.controller.js";
import { adjustStockSchema, transferStockSchema } from "./inventory.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.get("/", requirePermission("inventory:read"), inventoryController.list);
router.get("/movements", requirePermission("inventory:read"), inventoryController.movements);
router.get("/alerts", requirePermission("inventory:read"), inventoryController.alerts);
router.get("/valuation", requirePermission("inventory:value"), inventoryController.valuation);

router.post(
  "/adjustments",
  requirePermission("inventory:adjust"),
  validateRequest(adjustStockSchema),
  inventoryController.adjust
);
router.post(
  "/transfers",
  requirePermission("inventory:transfer"),
  validateRequest(transferStockSchema),
  inventoryController.transfer
);

export const inventoryRoutes = router;
