import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { customersService } from "./customers.service.js";

const create = catchAsync(async (req: Request, res: Response) => {
  const customer = await customersService.createCustomer(
    req.organization!.id,
    req.authUser!.id,
    req.body
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Customer created successfully",
    data: customer,
  });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await customersService.listCustomers(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Customers fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const getOne = catchAsync(async (req: Request, res: Response) => {
  const customer = await customersService.getCustomerById(
    req.organization!.id,
    String(req.params.id),
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Customer fetched successfully",
    data: customer,
  });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const customer = await customersService.updateCustomer(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.body
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Customer updated successfully",
    data: customer,
  });
});

const remove = catchAsync(async (req: Request, res: Response) => {
  const customer = await customersService.deleteCustomer(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Customer archived successfully",
    data: customer,
  });
});

export const customersController = { create, list, getOne, update, remove };
