import { Response } from "express";
import { PaginationMeta } from "../../shared/interfaces/index.js";

type TResponse<T> = {
  statusCode: number;
  success?: boolean;
  message: string;
  data: T | null;
  meta?: PaginationMeta;
};

export const sendResponse = <T>(res: Response, payload: TResponse<T>): void => {
  res.status(payload.statusCode).json({
    success: payload.success ?? true,
    message: payload.message,
    meta: payload.meta,
    data: payload.data,
  });
};
