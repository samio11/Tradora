import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { salesOrdersService } from "./sales-orders.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const so = await salesOrdersService.createSalesOrder(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    req.organization!.currency,
    req.organization!.defaultTaxRate,
    req.organization!.allowNegativeStock,
    req.body
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Sales order created successfully",
    data: so,
  });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await salesOrdersService.listSalesOrders(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Sales orders fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const getOne = catchAsync(async (req: Request, res: Response) => {
  const so = await salesOrdersService.getSalesOrderById(
    req.organization!.id,
    String(req.params.id),
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Sales order fetched successfully",
    data: so,
  });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const so = await salesOrdersService.updateSalesOrder({
    organizationId: req.organization!.id,
    allowNegativeStock: req.organization!.allowNegativeStock,
    userId: req.authUser!.id,
    memberRole: req.memberRole!,
    id: String(req.params.id),
    ...req.body,
  });
  sendResponse(res, {
    statusCode: 200,
    message: "Sales order updated successfully",
    data: so,
  });
});

const remove = catchAsync(async (req: Request, res: Response) => {
  const so = await salesOrdersService.deleteSalesOrder(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Sales order deleted successfully",
    data: so,
  });
});

export const salesOrdersController = { create, list, getOne, update, remove };
