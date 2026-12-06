import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { productsService } from "./products.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : undefined;
  const product = await productsService.createProduct(
    req.organization!.id,
    req.authUser!.id,
    req.body,
    files
  );
  sendResponse(res, { statusCode: 201, message: "Product created successfully", data: product });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await productsService.listProducts(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Products fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const getOne = catchAsync(async (req: Request, res: Response) => {
  const product = await productsService.getProductById(
    req.organization!.id,
    String(req.params.id),
    req.memberRole!
  );
  sendResponse(res, { statusCode: 200, message: "Product fetched successfully", data: product });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : undefined;
  const product = await productsService.updateProduct(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.body,
    files,
    req.memberRole!
  );
  sendResponse(res, { statusCode: 200, message: "Product updated successfully", data: product });
});

const remove = catchAsync(async (req: Request, res: Response) => {
  const product = await productsService.deleteProduct(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id)
  );
  sendResponse(res, { statusCode: 200, message: "Product archived successfully", data: product });
});

export const productsController = { create, list, getOne, update, remove };
