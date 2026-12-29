import type { Request, Response } from "express";
import { getAuthenticatedUserId } from "../middlewares/auth.middleware.js";
import * as businessService from "../services/business.service.js";
import { sendSuccess } from "../utils/response.js";
import type {
  CreateBusinessDto,
  UpdateBusinessDto,
} from "../validators/business.validator.js";
import { idParamSchema } from "../validators/common.validator.js";

export async function createBusinessController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const dto = req.body as CreateBusinessDto;
  const business = await businessService.createBusiness(ownerId, dto);
  return sendSuccess(res, business, 201, "Business created successfully");
}

export async function getAllBusinessesController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const businesses = await businessService.getAllBusinesses(ownerId);
  return sendSuccess(res, businesses);
}

export async function getBusinessByIdController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const business = await businessService.getBusinessById(ownerId, id);
  return sendSuccess(res, business);
}

export async function updateBusinessController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const dto = req.body as UpdateBusinessDto;
  const business = await businessService.updateBusiness(ownerId, id, dto);
  return sendSuccess(res, business, 200, "Business updated successfully");
}

export async function deleteBusinessController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  await businessService.deleteBusiness(ownerId, id);
  return sendSuccess(res, null, 200, "Business deleted successfully");
}
