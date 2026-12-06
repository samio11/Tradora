import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { purchaseOrdersService } from "./purchase-orders.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const po = await purchaseOrdersService.createPurchaseOrder(
    req.organization!.id,
    req.authUser!.id,
    req.organization!.currency,
    req.organization!.defaultTaxRate,
    req.body
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Purchase order created successfully",
    data: po,
  });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await purchaseOrdersService.listPurchaseOrders(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Purchase orders fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const getOne = catchAsync(async (req: Request, res: Response) => {
  const po = await purchaseOrdersService.getPurchaseOrderById(
    req.organization!.id,
    String(req.params.id),
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Purchase order fetched successfully",
    data: po,
  });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const po = await purchaseOrdersService.updatePurchaseOrder(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.body,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Purchase order updated successfully",
    data: po,
  });
});

const receive = catchAsync(async (req: Request, res: Response) => {
  const po = await purchaseOrdersService.receivePurchaseOrder({
    organizationId: req.organization!.id,
    userId: req.authUser!.id,
    memberRole: req.memberRole!,
    id: String(req.params.id),
    ...req.body,
  });
  sendResponse(res, {
    statusCode: 200,
    message: "Purchase order items received into inventory",
    data: po,
  });
});

const remove = catchAsync(async (req: Request, res: Response) => {
  const po = await purchaseOrdersService.deletePurchaseOrder(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Purchase order deleted successfully",
    data: po,
  });
});

export const purchaseOrdersController = { create, list, getOne, update, receive, remove };
