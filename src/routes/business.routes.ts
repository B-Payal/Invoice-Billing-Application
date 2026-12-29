import { Router } from "express";
import {
  createBusinessController,
  deleteBusinessController,
  getAllBusinessesController,
  getBusinessByIdController,
  updateBusinessController,
} from "../controllers/business.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  validateBody,
  validateParams,
} from "../middlewares/validate.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createBusinessSchema,
  updateBusinessSchema,
} from "../validators/business.validator.js";
import { idParamSchema } from "../validators/common.validator.js";

const router = Router();

router.use(authenticate);

router.post(
  "/",
  validateBody(createBusinessSchema),
  asyncHandler(createBusinessController)
);
router.get("/", asyncHandler(getAllBusinessesController));
router.get(
  "/:id",
  validateParams(idParamSchema),
  asyncHandler(getBusinessByIdController)
);
router.patch(
  "/:id",
  validateParams(idParamSchema),
  validateBody(updateBusinessSchema),
  asyncHandler(updateBusinessController)
);
router.delete(
  "/:id",
  validateParams(idParamSchema),
  asyncHandler(deleteBusinessController)
);

export default router;
