import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { analyticsController } from "./analytics.controller.js";

const router = Router();
router.use(authenticate, requireOrg);

router.get(
  "/dashboard",
  requirePermission("analytics:operational"),
  analyticsController.dashboard
);
router.get(
  "/activities",
  requirePermission("analytics:operational"),
  analyticsController.activities
);
router.get(
  "/notifications",
  requirePermission("notification:read"),
  analyticsController.notifications
);
router.patch(
  "/notifications/:id/read",
  requirePermission("notification:read"),
  analyticsController.readNotification
);
router.patch(
  "/notifications/read-all",
  requirePermission("notification:read"),
  analyticsController.readAllNotifications
);

export const analyticsRoutes = router;
