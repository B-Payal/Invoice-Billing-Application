import { Router } from "express";
import {
  cancelInvoiceController,
  createInvoiceController,
  deleteInvoiceController,
  downloadInvoicePdfController,
  finalizeInvoiceController,
  getInvoiceByIdController,
  getInvoicesController,
  updateInvoiceController,
} from "../controllers/invoice.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middlewares/validate.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  cancelInvoiceSchema,
  createInvoiceSchema,
  finalizeInvoiceSchema,
  listInvoicesQuerySchema,
  updateInvoiceSchema,
} from "../validators/invoice.validator.js";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  validateQuery(listInvoicesQuerySchema),
  asyncHandler(getInvoicesController)
);
router.post(
  "/",
  validateBody(createInvoiceSchema),
  asyncHandler(createInvoiceController)
);
router.get(
  "/:id",
  validateParams(idParamSchema),
  asyncHandler(getInvoiceByIdController)
);
router.get(
  "/:id/pdf",
  validateParams(idParamSchema),
  asyncHandler(downloadInvoicePdfController)
);
router.patch(
  "/:id",
  validateParams(idParamSchema),
  validateBody(updateInvoiceSchema),
  asyncHandler(updateInvoiceController)
);
router.post(
  "/:id/finalize",
  validateParams(idParamSchema),
  validateBody(finalizeInvoiceSchema),
  asyncHandler(finalizeInvoiceController)
);
router.post(
  "/:id/cancel",
  validateParams(idParamSchema),
  validateBody(cancelInvoiceSchema),
  asyncHandler(cancelInvoiceController)
);
router.delete(
  "/:id",
  validateParams(idParamSchema),
  asyncHandler(deleteInvoiceController)
);

export default router;
