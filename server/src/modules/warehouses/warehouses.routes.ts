import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { warehousesController } from "./warehouses.controller.js";
import { createWarehouseSchema, updateWarehouseSchema } from "./warehouses.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/",
  requirePermission("warehouse:write"),
  validateRequest(createWarehouseSchema),
  warehousesController.create
);
router.get("/", requirePermission("warehouse:read"), warehousesController.list);
router.get("/:id", requirePermission("warehouse:read"), warehousesController.getOne);
router.patch(
  "/:id",
  requirePermission("warehouse:write"),
  validateRequest(updateWarehouseSchema),
  warehousesController.update
);
router.delete("/:id", requirePermission("warehouse:delete"), warehousesController.remove);

export const warehousesRoutes = router;
