import { Router } from "express";
import {
  authenticate,
  requireAnyPermission,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { shipmentsController } from "./shipments.controller.js";
import { createShipmentSchema, updateShipmentSchema } from "./shipments.validation.js";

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
