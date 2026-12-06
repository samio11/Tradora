import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { usersService } from "./users.service.js";

const getProfile = catchAsync(async (req: Request, res: Response) => {
  const profile = await usersService.getProfile(req.authUser!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "User profile fetched",
    data: profile,
  });
});

const updateProfile = catchAsync(async (req: Request, res: Response) => {
  const updated = await usersService.updateProfile(req.authUser!.id, req.body, req.file);
  sendResponse(res, {
    statusCode: 200,
    message: "User profile updated",
    data: updated,
  });
});

const listMembers = catchAsync(async (req: Request, res: Response) => {
  const members = await usersService.listOrgMembers(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Team members fetched",
    data: members,
  });
});

const inviteMember = catchAsync(async (req: Request, res: Response) => {
  const invitation = await usersService.inviteMember({
    organizationId: req.organization!.id,
    organizationName: req.organization!.name,
    invitedById: req.authUser!.id,
    inviterName: req.authUser!.name,
    email: req.body.email,
    role: req.body.role,
    actorRole: req.memberRole!,
  });
  sendResponse(res, {
    statusCode: 201,
    message: "Invitation sent successfully",
    data: invitation,
  });
});

const listInvitations = catchAsync(async (req: Request, res: Response) => {
  const invitations = await usersService.listInvitations(req.organization!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Invitations fetched",
    data: invitations,
  });
});

const acceptInvitation = catchAsync(async (req: Request, res: Response) => {
  const result = await usersService.acceptInvitation(
    req.body.token,
    req.authUser!.id,
    req.authUser!.email
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Invitation accepted successfully",
    data: result,
  });
});

const cancelInvitation = catchAsync(async (req: Request, res: Response) => {
  const updated = await usersService.cancelInvitation(
    req.organization!.id,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Invitation cancelled",
    data: updated,
  });
});

const updateMemberRole = catchAsync(async (req: Request, res: Response) => {
  const updated = await usersService.updateMemberRole(
    req.organization!.id,
    String(req.params.memberId),
    req.body.role,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Member role updated",
    data: updated,
  });
});

const removeMember = catchAsync(async (req: Request, res: Response) => {
  await usersService.removeMember(
    req.organization!.id,
    String(req.params.memberId),
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Member removed from organization",
    data: null,
  });
});

export const usersController = {
  getProfile,
  updateProfile,
  listMembers,
  inviteMember,
  listInvitations,
  acceptInvitation,
  cancelInvitation,
  updateMemberRole,
  removeMember,
};
