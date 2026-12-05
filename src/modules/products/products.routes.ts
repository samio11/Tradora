import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware";
import { uploadImage } from "../../app/middlewares/upload";
import { validateRequest } from "../../app/middlewares/validateRequest";
import { productsController } from "./products.controller";
import { createProductSchema, updateProductSchema } from "./products.validation";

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
