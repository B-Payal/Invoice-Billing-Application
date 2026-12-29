import { Router } from "express";
import { loginController, meController } from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { loginSchema } from "../validators/auth.validator.js";

const router = Router();

// Public registration is intentionally disabled.
// Create authorized user accounts via the secure database seed script.
router.post("/login", validateBody(loginSchema), asyncHandler(loginController));
router.get("/me", authenticate, asyncHandler(meController));

export default router;
