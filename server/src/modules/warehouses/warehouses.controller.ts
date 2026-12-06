import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { warehousesService } from "./warehouses.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const warehouse = await warehousesService.createWarehouse(
    req.organization!.id,
    req.authUser!.id,
    req.body
  );
  sendResponse(res, { statusCode: 201, message: "Warehouse created successfully", data: warehouse });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await warehousesService.listWarehouses(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Warehouses fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const getOne = catchAsync(async (req: Request, res: Response) => {
  const warehouse = await warehousesService.getWarehouseById(
    req.organization!.id,
    String(req.params.id),
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, { statusCode: 200, message: "Warehouse fetched successfully", data: warehouse });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const warehouse = await warehousesService.updateWarehouse(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.body,
    req.memberRole!
  );
  sendResponse(res, { statusCode: 200, message: "Warehouse updated successfully", data: warehouse });
});

const remove = catchAsync(async (req: Request, res: Response) => {
  const warehouse = await warehousesService.deleteWarehouse(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id)
  );
  sendResponse(res, { statusCode: 200, message: "Warehouse archived successfully", data: warehouse });
});

export const warehousesController = { create, list, getOne, update, remove };
