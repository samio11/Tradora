import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { shipmentsService } from "./shipments.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const shipment = await shipmentsService.createShipment(
    req.organization!.id,
    req.authUser!.id,
    req.body
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Shipment created successfully",
    data: shipment,
  });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await shipmentsService.listShipments(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Shipments fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const getOne = catchAsync(async (req: Request, res: Response) => {
  const shipment = await shipmentsService.getShipmentById(
    req.organization!.id,
    String(req.params.id),
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Shipment fetched successfully",
    data: shipment,
  });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const shipment = await shipmentsService.updateShipment(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.memberRole!,
    req.body
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Shipment updated successfully",
    data: shipment,
  });
});

export const shipmentsController = { create, list, getOne, update };
