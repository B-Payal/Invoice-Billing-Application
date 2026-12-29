import { Router } from "express";
import { getDashboardController } from "../controllers/dashboard.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateQuery } from "../middlewares/validate.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { dashboardQuerySchema } from "../validators/invoice.validator.js";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  validateQuery(dashboardQuerySchema),
  asyncHandler(getDashboardController)
);

export default router;
