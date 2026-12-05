import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware";
import { analyticsController } from "./analytics.controller";

const router = Router();
router.use(authenticate, requireOrg);

router.get("/dashboard", requirePermission("analytics:read"), analyticsController.dashboard);
router.get("/activities", requirePermission("analytics:read"), analyticsController.activities);
router.get("/notifications", analyticsController.notifications);
router.patch("/notifications/:id/read", analyticsController.readNotification);
router.patch("/notifications/read-all", analyticsController.readAllNotifications);

export const analyticsRoutes = router;
