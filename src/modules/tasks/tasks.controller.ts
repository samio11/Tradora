import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { tasksService } from "./tasks.service.js";

const list = catchAsync(async (req: Request, res: Response) => {
  const result = await tasksService.listTasks(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    req.query as Record<string, unknown>
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Tasks fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const create = catchAsync(async (req: Request, res: Response) => {
  const task = await tasksService.createTask(
    req.organization!.id,
    req.authUser!.id,
    req.body
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Task assigned successfully",
    data: task,
  });
});

const update = catchAsync(async (req: Request, res: Response) => {
  const task = await tasksService.updateTask(
    req.organization!.id,
    String(req.params.id),
    req.authUser!.id,
    req.memberRole!,
    req.body
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Task updated successfully",
    data: task,
  });
});

export const tasksController = { list, create, update };
