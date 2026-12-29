import type { Request, Response } from "express";
import { getAuthenticatedUserId } from "../middlewares/auth.middleware.js";
import { getDashboardSummary } from "../services/dashboard.service.js";
import { sendSuccess } from "../utils/response.js";
import { dashboardQuerySchema } from "../validators/invoice.validator.js";

export async function getDashboardController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { businessId } = dashboardQuerySchema.parse(req.query);
  const summary = await getDashboardSummary(ownerId, businessId);
  return sendSuccess(res, summary);
}
