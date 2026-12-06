import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { transactionsService } from "./transactions.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const txRecord = await transactionsService.createTransaction(
    req.organization!.id,
    req.authUser!.id,
    req.organization!.currency,
    req.body
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Transaction recorded successfully",
    data: txRecord,
  });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await transactionsService.listTransactions(
    req.organization!.id,
    req.query as Record<string, unknown>
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Transactions fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const summary = catchAsync(async (req: Request, res: Response) => {
  const data = await transactionsService.getFinancialSummary(
    req.organization!.id,
    req.query as Record<string, unknown>
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Financial summary fetched successfully",
    data,
  });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const txRecord = await transactionsService.updateTransaction(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.body
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Transaction updated successfully",
    data: txRecord,
  });
});

const remove = catchAsync(async (req: Request, res: Response) => {
  await transactionsService.deleteTransaction(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Transaction deleted successfully",
    data: null,
  });
});

export const transactionsController = { create, list, summary, update, remove };
