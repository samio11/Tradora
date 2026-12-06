import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { uploadImage } from "../../app/middlewares/upload.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { organizationsController } from "./organizations.controller.js";
import {
  createOrganizationSchema,
  updateOrganizationSchema,
} from "./organizations.validation.js";

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /organizations:
 *   post:
 *     tags: [Organizations]
 *     summary: Create a new organization and assign creator as OWNER
 *     responses:
 *       201:
 *         description: Organization created
 *   get:
 *     tags: [Organizations]
 *     summary: List organizations the authenticated user belongs to
 *     responses:
 *       200:
 *         description: List of organizations
 */
router.post("/", validateRequest(createOrganizationSchema), organizationsController.createOrganization);
router.get("/", organizationsController.listOrganizations);

router.get("/:id", organizationsController.getOrganization);
router.post("/:id/switch", organizationsController.switchOrganization);

router.patch(
  "/:id",
  requireOrg,
  requirePermission("org:update"),
  validateRequest(updateOrganizationSchema),
  organizationsController.updateOrganization
);

router.post(
  "/:id/logo",
  requireOrg,
  requirePermission("org:update"),
  uploadImage.single("logo"),
  organizationsController.uploadLogo
);

router.delete(
  "/:id",
  requireOrg,
  requirePermission("org:delete"),
  organizationsController.deleteOrganization
);

export const organizationsRoutes = router;
