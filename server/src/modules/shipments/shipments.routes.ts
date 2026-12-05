import { Router } from "express";
import {
  authenticate,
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
  requirePermission("shipment:write"),
  validateRequest(createShipmentSchema),
  shipmentsController.create
);
router.get("/", requirePermission("shipment:read"), shipmentsController.list);
router.get("/:id", requirePermission("shipment:read"), shipmentsController.getOne);
router.patch(
  "/:id",
  requirePermission("shipment:write"),
  validateRequest(updateShipmentSchema),
  shipmentsController.update
);

export const shipmentsRoutes = router;
