import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { MulterError } from "multer";
import { ZodError } from "zod";
import config from "../config/index.js";
import { logger } from "../config/logger.js";
import { AppError } from "../errors/AppError.js";
import { handlePrismaError } from "../errors/handlePrismaError.js";
import { handleZodError } from "../errors/handleZodError.js";
import { TErrorSources } from "../interface/error.js";

export const globalErrorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = 500;
  let message = "Internal server error";
  let errorSources: TErrorSources = [{ path: "", message: "Unexpected server error" }];

  if (err instanceof ZodError) {
    const formatted = handleZodError(err);
    statusCode = formatted.statusCode;
    message = formatted.message;
    errorSources = formatted.errorSources;
  } else if (
    err instanceof Prisma.PrismaClientKnownRequestError ||
    err instanceof Prisma.PrismaClientValidationError
  ) {
    const formatted = handlePrismaError(err);
    statusCode = formatted.statusCode;
    message = formatted.message;
    errorSources = formatted.errorSources;
  } else if (err instanceof MulterError) {
    statusCode = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "File size exceeds allowed limit" : err.message;
    errorSources = [{ path: err.field ?? "file", message }];
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errorSources = [{ path: "", message: err.message }];
  } else if (err instanceof Error) {
    message = config.NODE_ENV === "production" ? "Internal server error" : err.message;
    errorSources = [{ path: "", message }];
  }

  logger.error(
    {
      err: err instanceof Error ? { name: err.name, message: err.message } : err,
      method: req.method,
      path: req.originalUrl,
      statusCode,
    },
    message
  );

  res.status(statusCode).json({
    success: false,
    message,
    errorSources,
    ...(config.NODE_ENV === "development" && err instanceof Error ? { stack: err.stack } : {}),
  });
};
