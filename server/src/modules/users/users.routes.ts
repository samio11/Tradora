import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware.js";
import { uploadImage } from "../../app/middlewares/upload.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { usersController } from "./users.controller.js";
import {
  acceptInvitationSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
  updateProfileSchema,
} from "./users.validation.js";

const router = Router();

router.use(authenticate);

router.get("/profile", usersController.getProfile);
router.patch(
  "/profile",
  uploadImage.single("avatar"),
  validateRequest(updateProfileSchema),
  usersController.updateProfile
);

router.post(
  "/invitations/accept",
  validateRequest(acceptInvitationSchema),
  usersController.acceptInvitation
);

// Organization-scoped team endpoints
router.get(
  "/members",
  requireOrg,
  requirePermission("team:read"),
  usersController.listMembers
);
router.get("/invitations", requireOrg, requirePermission("org:invite"), usersController.listInvitations);
router.post(
  "/invitations",
  requireOrg,
  requirePermission("org:invite"),
  validateRequest(inviteMemberSchema),
  usersController.inviteMember
);
router.delete(
  "/invitations/:id",
  requireOrg,
  requirePermission("org:invite"),
  usersController.cancelInvitation
);
router.patch(
  "/members/:memberId/role",
  requireOrg,
  requirePermission("org:manage_members"),
  validateRequest(updateMemberRoleSchema),
  usersController.updateMemberRole
);
router.delete(
  "/members/:memberId",
  requireOrg,
  requirePermission("org:manage_members"),
  usersController.removeMember
);

export const usersRoutes = router;
