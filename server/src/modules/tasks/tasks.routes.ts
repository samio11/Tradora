import { Router } from "express";
import {
  authenticate,
  requireAnyPermission,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { tasksController } from "./tasks.controller.js";
import { createTaskSchema, updateTaskSchema } from "./tasks.validation.js";

const router = Router();
router.use(authenticate, requireOrg);

router.get("/", requirePermission("task:read"), tasksController.list);
router.post(
  "/",
  requirePermission("task:manage"),
  validateRequest(createTaskSchema),
  tasksController.create
);
router.patch(
  "/:id",
  requireAnyPermission("task:manage", "task:update_assigned"),
  validateRequest(updateTaskSchema),
  tasksController.update
);

export const tasksRoutes = router;
