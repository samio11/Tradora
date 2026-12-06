import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { categoriesController } from "./categories.controller.js";
import { createCategorySchema, updateCategorySchema } from "./categories.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/",
  requirePermission("category:write"),
  validateRequest(createCategorySchema),
  categoriesController.create
);
router.get("/", requirePermission("catalog:read"), categoriesController.list);
router.get("/:id", requirePermission("catalog:read"), categoriesController.getOne);
router.patch(
  "/:id",
  requirePermission("category:write"),
  validateRequest(updateCategorySchema),
  categoriesController.update
);
router.delete("/:id", requirePermission("catalog:delete"), categoriesController.remove);

export const categoriesRoutes = router;
