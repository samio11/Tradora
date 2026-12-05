import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync";
import { sendResponse } from "../../app/utils/sendResponse";
import { procurementService } from "./procurement.service";

const reorderSuggestions = catchAsync(async (req: Request, res: Response) => {
  const data = await procurementService.getReorderSuggestions(req.organization!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Procurement reorder suggestions fetched",
    data,
  });
});

const supplierPerformance = catchAsync(async (req: Request, res: Response) => {
  const data = await procurementService.getSupplierPerformance(req.organization!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Supplier performance metrics fetched",
    data,
  });
});

const generatePO = catchAsync(async (req: Request, res: Response) => {
  const po = await procurementService.generateDraftPurchaseOrder(
    req.organization!.id,
    req.authUser!.id,
    req.organization!.currency,
    req.organization!.defaultTaxRate,
    req.body
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Draft purchase order generated from reorder suggestions",
    data: po,
  });
});

export const procurementController = {
  reorderSuggestions,
  supplierPerformance,
  generatePO,
};
