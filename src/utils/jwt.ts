import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { AuthUser } from "../types/api.js";
import { AppError } from "./appError.js";

interface JwtPayloadShape {
  sub: string;
  email: string;
}

export function signAccessToken(user: AuthUser): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };

  return jwt.sign({ email: user.email }, env.JWT_SECRET, {
    ...options,
    subject: user.id,
  });
}

export function verifyAccessToken(token: string): AuthUser {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.sub !== "string" ||
      typeof (decoded as Partial<JwtPayloadShape>).email !== "string"
    ) {
      throw AppError.unauthorized("Invalid authentication token");
    }

    return {
      id: decoded.sub,
      email: (decoded as JwtPayloadShape).email,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw AppError.unauthorized("Invalid or expired authentication token");
  }
}
