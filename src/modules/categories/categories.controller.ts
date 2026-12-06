import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { categoriesService } from "./categories.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const category = await categoriesService.createCategory(
    req.organization!.id,
    req.authUser!.id,
    req.body
  );
  sendResponse(res, { statusCode: 201, message: "Category created successfully", data: category });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await categoriesService.listCategories(
    req.organization!.id,
    req.query as Record<string, unknown>
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Categories fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const getOne = catchAsync(async (req: Request, res: Response) => {
  const category = await categoriesService.getCategoryById(
    req.organization!.id,
    String(req.params.id)
  );
  sendResponse(res, { statusCode: 200, message: "Category fetched successfully", data: category });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const category = await categoriesService.updateCategory(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.body
  );
  sendResponse(res, { statusCode: 200, message: "Category updated successfully", data: category });
});

const remove = catchAsync(async (req: Request, res: Response) => {
  const category = await categoriesService.deleteCategory(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id)
  );
  sendResponse(res, { statusCode: 200, message: "Category deleted successfully", data: category });
});

export const categoriesController = { create, list, getOne, update, remove };
