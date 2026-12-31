import type { Request, Response } from "express";
import { getAuthenticatedUserId } from "../middlewares/auth.middleware.js";
import * as invoiceService from "../services/invoice.service.js";
import { generateInvoicePdfBuffer } from "../services/pdf.service.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  listInvoicesQuerySchema,
  type CancelInvoiceDto,
  type CreateInvoiceDto,
  type FinalizeInvoiceDto,
  type UpdateInvoiceDto,
} from "../validators/invoice.validator.js";

export async function getInvoicesController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const query = listInvoicesQuerySchema.parse(req.query);
  const { items, meta } = await invoiceService.getInvoices(ownerId, query);
  return sendPaginated(res, items, meta);
}

export async function getInvoiceByIdController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const invoice = await invoiceService.getInvoiceById(ownerId, id);
  return sendSuccess(res, invoice);
}

export async function createInvoiceController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const dto = req.body as CreateInvoiceDto;
  const invoice = await invoiceService.createInvoice(ownerId, dto);
  const noun = invoice.billingMode === "WITH_GST" ? "Invoice" : "Receipt";
  const message =
    invoice.status === "FINALIZED"
      ? `${noun} finalized successfully`
      : `Draft ${noun.toLowerCase()} saved successfully`;
  return sendSuccess(res, invoice, 201, message);
}

export async function updateInvoiceController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const dto = req.body as UpdateInvoiceDto;
  const invoice = await invoiceService.updateDraftInvoice(ownerId, id, dto);
  const noun = invoice.billingMode === "WITH_GST" ? "invoice" : "receipt";
  return sendSuccess(res, invoice, 200, `Draft ${noun} updated successfully`);
}

export async function finalizeInvoiceController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const dto = (req.body ?? {}) as FinalizeInvoiceDto;
  const invoice = await invoiceService.finalizeInvoice(ownerId, id, dto);
  const noun = invoice.billingMode === "WITH_GST" ? "Invoice" : "Receipt";
  return sendSuccess(res, invoice, 200, `${noun} finalized successfully`);
}

export async function cancelInvoiceController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const dto = (req.body ?? {}) as CancelInvoiceDto;
  const invoice = await invoiceService.cancelInvoice(ownerId, id, dto);
  const noun = invoice.billingMode === "WITH_GST" ? "Invoice" : "Receipt";
  return sendSuccess(res, invoice, 200, `${noun} cancelled successfully`);
}

export async function deleteInvoiceController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  await invoiceService.deleteDraftInvoice(ownerId, id);
  return sendSuccess(res, null, 200, "Draft record deleted successfully");
}

export async function downloadInvoicePdfController(
  req: Request,
  res: Response
) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const invoice = await invoiceService.getInvoiceById(ownerId, id);
  const buffer = await generateInvoicePdfBuffer(invoice);

  const prefix = invoice.billingMode === "WITH_GST" ? "invoice" : "receipt";
  const safeNumber = (invoice.invoiceNumber || `draft-${invoice.id}`).replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${prefix}-${safeNumber}.pdf"`
  );
  res.setHeader("Content-Length", String(buffer.length));
  res.status(200).send(buffer);
}
