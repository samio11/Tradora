import { Router } from "express";
import {
  authenticate,
  requireAnyPermission,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { purchaseOrdersController } from "./purchase-orders.controller.js";
import {
  createPurchaseOrderSchema,
  receivePurchaseOrderSchema,
  updatePurchaseOrderSchema,
} from "./purchase-orders.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/",
  requirePermission("order:write"),
  validateRequest(createPurchaseOrderSchema),
  purchaseOrdersController.create
);
router.get("/", requirePermission("order:read"), purchaseOrdersController.list);
router.get("/:id", requirePermission("order:read"), purchaseOrdersController.getOne);
router.patch(
  "/:id",
  requireAnyPermission("order:write", "order:update_assigned"),
  validateRequest(updatePurchaseOrderSchema),
  purchaseOrdersController.update
);
router.post(
  "/:id/receive",
  requirePermission("order:receive"),
  validateRequest(receivePurchaseOrderSchema),
  purchaseOrdersController.receive
);
router.delete("/:id", requirePermission("order:delete"), purchaseOrdersController.remove);

export const purchaseOrdersRoutes = router;
