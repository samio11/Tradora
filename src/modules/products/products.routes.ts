import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { uploadImage } from "../../app/middlewares/upload.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { productsController } from "./products.controller.js";
import { createProductSchema, updateProductSchema } from "./products.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/",
  requirePermission("catalog:write"),
  uploadImage.array("images", 5),
  validateRequest(createProductSchema),
  productsController.create
);
router.get("/", requirePermission("catalog:read"), productsController.list);
router.get("/:id", requirePermission("catalog:read"), productsController.getOne);
router.patch(
  "/:id",
  requirePermission("catalog:write"),
  uploadImage.array("images", 5),
  validateRequest(updateProductSchema),
  productsController.update
);
router.delete("/:id", requirePermission("catalog:delete"), productsController.remove);

export const productsRoutes = router;
