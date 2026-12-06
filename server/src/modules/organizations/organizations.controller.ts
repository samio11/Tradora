import { Request, Response } from "express";
import { AppError } from "../../app/errors/AppError.js";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { organizationsService } from "./organizations.service.js";

const createOrganization = catchAsync(async (req: Request, res: Response) => {
  const org = await organizationsService.createOrganization(req.authUser!.id, req.body);
  sendResponse(res, {
    statusCode: 201,
    message: "Organization created successfully",
    data: org,
  });
});

const listOrganizations = catchAsync(async (req: Request, res: Response) => {
  const orgs = await organizationsService.listUserOrganizations(req.authUser!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Organizations fetched successfully",
    data: orgs,
  });
});

const getOrganization = catchAsync(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const result = await organizationsService.getOrganizationById(id, req.authUser!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Organization fetched successfully",
    data: result,
  });
});

const updateOrganization = catchAsync(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (req.organization && req.organization.id !== id) {
    throw new AppError(403, "Organization mismatch with active tenant context");
  }
  const updated = await organizationsService.updateOrganization(id, req.authUser!.id, req.body);
  sendResponse(res, {
    statusCode: 200,
    message: "Organization updated successfully",
    data: updated,
  });
});

const uploadLogo = catchAsync(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (req.organization && req.organization.id !== id) {
    throw new AppError(403, "Organization mismatch with active tenant context");
  }
  const updated = await organizationsService.uploadOrganizationLogo(
    id,
    req.authUser!.id,
    req.file
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Organization logo updated successfully",
    data: updated,
  });
});

const switchOrganization = catchAsync(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const result = await organizationsService.switchActiveOrganization(id, req.authUser!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Active organization switched",
    data: result,
  });
});

const deleteOrganization = catchAsync(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (req.organization && req.organization.id !== id) {
    throw new AppError(403, "Organization mismatch with active tenant context");
  }
  const deleted = await organizationsService.deleteOrganization(id, req.authUser!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Organization archived successfully",
    data: deleted,
  });
});

export const organizationsController = {
  createOrganization,
  listOrganizations,
  getOrganization,
  updateOrganization,
  uploadLogo,
  switchOrganization,
  deleteOrganization,
};
