import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { inventoryService } from "./inventory.service.js";

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await inventoryService.listInventory(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Inventory fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const adjust = catchAsync(async (req: Request, res: Response) => {
  const result = await inventoryService.adjustStock({
    organizationId: req.organization!.id,
    allowNegativeStock: req.organization!.allowNegativeStock,
    userId: req.authUser!.id,
    ...req.body,
  });
  sendResponse(res, {
    statusCode: 201,
    message: "Inventory adjusted successfully",
    data: result,
  });
});

const transfer = catchAsync(async (req: Request, res: Response) => {
  const result = await inventoryService.transferStock({
    organizationId: req.organization!.id,
    allowNegativeStock: req.organization!.allowNegativeStock,
    userId: req.authUser!.id,
    ...req.body,
  });
  sendResponse(res, {
    statusCode: 201,
    message: "Stock transferred successfully",
    data: result,
  });
});

const movements = catchAsync(async (req: Request, res: Response) => {
  const result = await inventoryService.listMovements(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Stock movements fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const alerts = catchAsync(async (req: Request, res: Response) => {
  const items = await inventoryService.getLowStockAlerts(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Low stock alerts fetched successfully",
    data: items,
  });
});

const valuation = catchAsync(async (req: Request, res: Response) => {
  const data = await inventoryService.getInventoryValuation(req.organization!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Inventory valuation computed successfully",
    data,
  });
});

export const inventoryController = {
  list,
  adjust,
  transfer,
  movements,
  alerts,
  valuation,
};
