import { Router } from "express";
import {
  createClientController,
  deleteClientController,
  getClientByIdController,
  getClientsController,
  updateClientController,
} from "../controllers/client.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middlewares/validate.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createClientSchema,
  listClientsQuerySchema,
  updateClientSchema,
} from "../validators/client.validator.js";
import { idParamSchema } from "../validators/common.validator.js";

const router = Router();

router.use(authenticate);

router.post(
  "/",
  validateBody(createClientSchema),
  asyncHandler(createClientController)
);
router.get(
  "/",
  validateQuery(listClientsQuerySchema),
  asyncHandler(getClientsController)
);
router.get(
  "/:id",
  validateParams(idParamSchema),
  asyncHandler(getClientByIdController)
);
router.patch(
  "/:id",
  validateParams(idParamSchema),
  validateBody(updateClientSchema),
  asyncHandler(updateClientController)
);
router.delete(
  "/:id",
  validateParams(idParamSchema),
  asyncHandler(deleteClientController)
);

export default router;
