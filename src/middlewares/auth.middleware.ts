import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/appError.js";
import { verifyAccessToken } from "../utils/jwt.js";

export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw AppError.unauthorized("Missing or invalid authorization header");
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw AppError.unauthorized("Authentication token is required");
  }

  req.user = verifyAccessToken(token);
  next();
}

export function getAuthenticatedUserId(req: Request): string {
  if (!req.user?.id) {
    throw AppError.unauthorized();
  }
  return req.user.id;
}
