import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { suppliersService } from "./suppliers.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const supplier = await suppliersService.createSupplier(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    req.body
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Supplier created successfully",
    data: supplier,
  });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await suppliersService.listSuppliers(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Suppliers fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const getOne = catchAsync(async (req: Request, res: Response) => {
  const supplier = await suppliersService.getSupplierById(
    req.organization!.id,
    String(req.params.id),
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Supplier fetched successfully",
    data: supplier,
  });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const supplier = await suppliersService.updateSupplier(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.body,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Supplier updated successfully",
    data: supplier,
  });
});

const remove = catchAsync(async (req: Request, res: Response) => {
  const supplier = await suppliersService.deleteSupplier(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Supplier archived successfully",
    data: supplier,
  });
});

export const suppliersController = { create, list, getOne, update, remove };
