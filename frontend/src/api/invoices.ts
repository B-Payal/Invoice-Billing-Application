import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  BillingMode,
  CreateInvoicePayload,
  Invoice,
  InvoiceStatus,
  InvoiceSummary,
  UpdateInvoicePayload,
} from "../types";
import { apiClient } from "./client";

export interface InvoiceListParams {
  page?: number;
  limit?: number;
  search?: string;
  businessId?: string;
  billingMode?: BillingMode;
  status?: InvoiceStatus;
  fromDate?: string;
  toDate?: string;
}

export async function fetchInvoices(params: InvoiceListParams = {}) {
  const response = await apiClient.get<ApiPaginatedResponse<InvoiceSummary>>(
    "/invoices",
    { params }
  );
  return response.data;
}

export async function fetchInvoiceById(id: string) {
  const response = await apiClient.get<ApiSuccessResponse<Invoice>>(
    `/invoices/${id}`
  );
  return response.data.data;
}

export async function createInvoice(payload: CreateInvoicePayload) {
  const response = await apiClient.post<ApiSuccessResponse<Invoice>>(
    "/invoices",
    payload
  );
  return response.data.data;
}

export async function updateInvoice(
  id: string,
  payload: UpdateInvoicePayload
) {
  const response = await apiClient.patch<ApiSuccessResponse<Invoice>>(
    `/invoices/${id}`,
    payload
  );
  return response.data.data;
}

export async function finalizeInvoice(
  id: string,
  payload: { invoiceNumber?: string | null; invoiceDate?: string } = {}
) {
  const response = await apiClient.post<ApiSuccessResponse<Invoice>>(
    `/invoices/${id}/finalize`,
    payload
  );
  return response.data.data;
}

export async function cancelInvoice(id: string, reason?: string | null) {
  const response = await apiClient.post<ApiSuccessResponse<Invoice>>(
    `/invoices/${id}/cancel`,
    { reason: reason || null }
  );
  return response.data.data;
}

export async function deleteDraftInvoice(id: string) {
  const response = await apiClient.delete<ApiSuccessResponse<null>>(
    `/invoices/${id}`
  );
  return response.data;
}

export async function downloadInvoicePdf(
  id: string,
  invoiceNumber?: string | null,
  billingMode: BillingMode = "WITH_GST"
) {
  const response = await apiClient.get<Blob>(`/invoices/${id}/pdf`, {
    responseType: "blob",
  });
  const blobUrl = URL.createObjectURL(response.data);
  const prefix = billingMode === "WITH_GST" ? "invoice" : "receipt";
  const safeName = (invoiceNumber || `draft-${id}`).replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = `${prefix}-${safeName}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}
