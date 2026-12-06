import { Router } from "express";
import {
  authenticate,
  requireAnyPermission,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware";
import { validateRequest } from "../../app/middlewares/validateRequest";
import { shipmentsController } from "./shipments.controller";
import { createShipmentSchema, updateShipmentSchema } from "./shipments.validation";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/",
  requirePermission("shipment:create"),
  validateRequest(createShipmentSchema),
  shipmentsController.create
);
router.get("/", requirePermission("shipment:read"), shipmentsController.list);
router.get("/:id", requirePermission("shipment:read"), shipmentsController.getOne);
router.patch(
  "/:id",
  requireAnyPermission("shipment:update", "shipment:update_assigned"),
  validateRequest(updateShipmentSchema),
  shipmentsController.update
);

export const shipmentsRoutes = router;
