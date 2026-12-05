import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware";
import { validateRequest } from "../../app/middlewares/validateRequest";
import { customersController } from "./customers.controller";
import { createCustomerSchema, updateCustomerSchema } from "./customers.validation";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/",
  requirePermission("customer:write"),
  validateRequest(createCustomerSchema),
  customersController.create
);
router.get("/", requirePermission("customer:read"), customersController.list);
router.get("/:id", requirePermission("customer:read"), customersController.getOne);
router.patch(
  "/:id",
  requirePermission("customer:write"),
  validateRequest(updateCustomerSchema),
  customersController.update
);
router.delete("/:id", requirePermission("customer:delete"), customersController.remove);

export const customersRoutes = router;
