import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware";
import { validateRequest } from "../../app/middlewares/validateRequest";
import { purchaseOrdersController } from "./purchase-orders.controller";
import {
  createPurchaseOrderSchema,
  receivePurchaseOrderSchema,
  updatePurchaseOrderSchema,
} from "./purchase-orders.validation";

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
  requirePermission("order:approve"),
  validateRequest(updatePurchaseOrderSchema),
  purchaseOrdersController.update
);
router.post(
  "/:id/receive",
  requirePermission("inventory:adjust"),
  validateRequest(receivePurchaseOrderSchema),
  purchaseOrdersController.receive
);
router.delete("/:id", requirePermission("order:delete"), purchaseOrdersController.remove);

export const purchaseOrdersRoutes = router;
