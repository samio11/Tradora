import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { suppliersController } from "./suppliers.controller.js";
import { createSupplierSchema, updateSupplierSchema } from "./suppliers.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

/**
 * @openapi
 * /suppliers:
 *   post:
 *     tags: [Suppliers]
 *     summary: Create a supplier
 *     responses:
 *       201: { description: Supplier created }
 *   get:
 *     tags: [Suppliers]
 *     summary: List suppliers with pagination, filtering, and search
 *     responses:
 *       200: { description: Suppliers list }
 */
router.post(
  "/",
  requirePermission("supplier:write"),
  validateRequest(createSupplierSchema),
  suppliersController.create
);
router.get("/", requirePermission("supplier:read"), suppliersController.list);
router.get("/:id", requirePermission("supplier:read"), suppliersController.getOne);
router.patch(
  "/:id",
  requirePermission("supplier:write"),
  validateRequest(updateSupplierSchema),
  suppliersController.update
);
router.delete("/:id", requirePermission("supplier:delete"), suppliersController.remove);

export const suppliersRoutes = router;
