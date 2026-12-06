import { Router } from "express";
import {
  authenticate,
  requireAnyPermission,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { salesOrdersController } from "./sales-orders.controller.js";
import { createSalesOrderSchema, updateSalesOrderSchema } from "./sales-orders.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/",
  requirePermission("order:write"),
  validateRequest(createSalesOrderSchema),
  salesOrdersController.create
);
router.get("/", requirePermission("order:read"), salesOrdersController.list);
router.get("/:id", requirePermission("order:read"), salesOrdersController.getOne);
router.patch(
  "/:id",
  requireAnyPermission("order:write", "order:update_assigned"),
  validateRequest(updateSalesOrderSchema),
  salesOrdersController.update
);
router.delete("/:id", requirePermission("order:delete"), salesOrdersController.remove);

export const salesOrdersRoutes = router;
