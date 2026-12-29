import { Router } from "express";
import {
  createProductController,
  deleteProductController,
  getProductByIdController,
  getProductsController,
  updateProductController,
} from "../controllers/product.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middlewares/validate.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  createProductSchema,
  listProductsQuerySchema,
  updateProductSchema,
} from "../validators/product.validator.js";

const router = Router();

router.use(authenticate);

router.post(
  "/",
  validateBody(createProductSchema),
  asyncHandler(createProductController)
);
router.get(
  "/",
  validateQuery(listProductsQuerySchema),
  asyncHandler(getProductsController)
);
router.get(
  "/:id",
  validateParams(idParamSchema),
  asyncHandler(getProductByIdController)
);
router.patch(
  "/:id",
  validateParams(idParamSchema),
  validateBody(updateProductSchema),
  asyncHandler(updateProductController)
);
router.delete(
  "/:id",
  validateParams(idParamSchema),
  asyncHandler(deleteProductController)
);

export default router;
