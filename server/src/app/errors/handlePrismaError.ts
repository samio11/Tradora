import { Prisma } from "@prisma/client";
import { TErrorSources, TGenericError } from "../interface/error.js";

export const handlePrismaError = (
  err: Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError
): TGenericError => {
  if (err instanceof Prisma.PrismaClientValidationError) {
    return {
      statusCode: 400,
      message: "Invalid database query parameters",
      errorSources: [{ path: "", message: "Invalid query or field type" }],
    };
  }

  let statusCode = 400;
  let message = "Database operation failed";
  let errorSources: TErrorSources = [{ path: "", message }];

  switch (err.code) {
    case "P2002": {
      statusCode = 409;
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(", ")
        : String(err.meta?.target ?? "field");
      message = `Duplicate value for unique field: ${target}`;
      errorSources = [{ path: target, message }];
      break;
    }
    case "P2003": {
      statusCode = 400;
      const fieldName = String(err.meta?.field_name ?? "reference");
      message = `Invalid foreign key reference: ${fieldName}`;
      errorSources = [{ path: fieldName, message }];
      break;
    }
    case "P2025": {
      statusCode = 404;
      message = "Requested record was not found";
      errorSources = [{ path: "", message }];
      break;
    }
    default: {
      statusCode = 400;
      message = "Database request error";
      errorSources = [{ path: "", message }];
    }
  }

  return {
    statusCode,
    message,
    errorSources,
  };
};
