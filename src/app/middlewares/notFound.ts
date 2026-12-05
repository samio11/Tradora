import { NextFunction, Request, Response } from "express";

export const notFound = (req: Request, res: Response, _next: NextFunction): void => {
  res.status(404).json({
    success: false,
    message: `API route not found: ${req.method} ${req.originalUrl}`,
    errorSources: [{ path: req.originalUrl, message: "Route does not exist" }],
  });
};
