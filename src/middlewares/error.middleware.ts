import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler, Response } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import type { ApiErrorDetail, ApiErrorResponse } from "../types/api.js";
import { AppError } from "../utils/appError.js";

function sendError(
  res: Response,
  statusCode: number,
  message: string,
  code: string,
  errors?: ApiErrorDetail[]
): void {
  const payload: ApiErrorResponse = {
    success: false,
    message,
    code,
    ...(errors && errors.length > 0 ? { errors } : {}),
  };
  res.status(statusCode).json(payload);
}

function handlePrismaKnownError(
  err: Prisma.PrismaClientKnownRequestError,
  res: Response
): void {
  switch (err.code) {
    case "P2002": {
      const target = err.meta?.target;
      const fields = Array.isArray(target)
        ? target.map(String).join(", ")
        : typeof target === "string"
          ? target
          : "field";
      sendError(
        res,
        409,
        `A record with this ${fields} already exists`,
        "UNIQUE_CONSTRAINT_VIOLATION"
      );
      return;
    }
    case "P2025":
      sendError(res, 404, "Requested record was not found", "NOT_FOUND");
      return;
    case "P2003":
      sendError(
        res,
        409,
        "Operation cannot be completed because this record is referenced elsewhere",
        "FOREIGN_KEY_CONSTRAINT_VIOLATION"
      );
      return;
    case "P2023":
      sendError(res, 400, "Invalid record identifier format", "INVALID_ID");
      return;
    case "P2000":
      sendError(
        res,
        400,
        "Provided value exceeds the maximum allowed length",
        "VALUE_TOO_LONG"
      );
      return;
    default:
      sendError(res, 400, "Database request could not be completed", "DB_ERROR");
  }
}

export const globalErrorHandler: ErrorRequestHandler = (
  err,
  _req,
  res,
  _next
) => {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message, err.code, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const errors: ApiErrorDetail[] = err.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
    sendError(res, 400, "Validation failed", "VALIDATION_ERROR", errors);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    handlePrismaKnownError(err, res);
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    sendError(res, 400, "Invalid data provided for request", "INVALID_DATA");
    return;
  }

  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400 &&
    "body" in err
  ) {
    sendError(res, 400, "Malformed JSON request body", "INVALID_JSON");
    return;
  }

  // Log unexpected server errors internally without exposing details to clients.
  if (env.NODE_ENV !== "test") {
    console.error("[UnhandledError]", err);
  }

  sendError(res, 500, "Internal server error", "INTERNAL_SERVER_ERROR");
};
