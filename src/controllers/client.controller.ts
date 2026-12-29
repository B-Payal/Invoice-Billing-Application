import type { Request, Response } from "express";
import { getAuthenticatedUserId } from "../middlewares/auth.middleware.js";
import * as clientService from "../services/client.service.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";
import {
  listClientsQuerySchema,
  type CreateClientDto,
  type UpdateClientDto,
} from "../validators/client.validator.js";
import { idParamSchema } from "../validators/common.validator.js";

export async function createClientController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const dto = req.body as CreateClientDto;
  const client = await clientService.createClient(ownerId, dto);
  return sendSuccess(res, client, 201, "Customer created successfully");
}

export async function getClientsController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const query = listClientsQuerySchema.parse(req.query);
  const { items, meta } = await clientService.getClients(ownerId, query);
  return sendPaginated(res, items, meta);
}

export async function getClientByIdController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const client = await clientService.getClientById(ownerId, id);
  return sendSuccess(res, client);
}

export async function updateClientController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const dto = req.body as UpdateClientDto;
  const client = await clientService.updateClient(ownerId, id, dto);
  return sendSuccess(res, client, 200, "Customer updated successfully");
}

export async function deleteClientController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const result = await clientService.deleteOrDeactivateClient(ownerId, id);

  if (result.action === "deactivated") {
    return sendSuccess(
      res,
      { action: result.action, client: result.client },
      200,
      "Customer has existing invoices and was deactivated instead of deleted"
    );
  }

  return sendSuccess(
    res,
    { action: result.action, client: null },
    200,
    "Customer deleted successfully"
  );
}
