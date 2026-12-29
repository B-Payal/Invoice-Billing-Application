import type { Request, Response } from "express";
import { getAuthenticatedUserId } from "../middlewares/auth.middleware.js";
import * as authService from "../services/auth.service.js";
import { sendSuccess } from "../utils/response.js";
import type { LoginDto } from "../validators/auth.validator.js";

export async function loginController(req: Request, res: Response) {
  const dto = req.body as LoginDto;
  const result = await authService.loginUser(dto);
  return sendSuccess(res, result, 200, "Logged in successfully");
}

export async function meController(req: Request, res: Response) {
  const userId = getAuthenticatedUserId(req);
  const user = await authService.getUserProfile(userId);
  return sendSuccess(res, user);
}
