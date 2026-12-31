export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiPaginatedResponse<T> {
  success: true;
  data: T[];
  meta: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code: string;
  errors?: ApiErrorDetail[];
}

export interface User {
  id: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface Business {
  id: string;
  name: string;
  legalName: string;
  gstin: string;
  address: string;
  state: string;
  stateCode: string;
  phone: string | null;
  email: string | null;
  logo: string | null;
  invoicePrefix: string;
  termsAndConditions: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  bankBranch: string | null;
  upiId: string | null;
  signatoryLabel: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    invoices: number;
  };
}

export interface BusinessPayload {
  name: string;
  legalName: string;
  gstin: string;
  address: string;
  state: string;
  stateCode: string;
  phone?: string | null;
  email?: string | null;
  logo?: string | null;
  invoicePrefix: string;
  termsAndConditions?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankIfsc?: string | null;
  bankBranch?: string | null;
  upiId?: string | null;
  signatoryLabel?: string | null;
}

export interface Product {
  id: string;
  name: string;
  sku: string | null;
  description: string | null;
  basePrice: string;
  defaultGstRate: string;
  hsnCode: string | null;
  unit: string;
  isActive: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    invoiceItems: number;
  };
}

export interface ProductPayload {
  name: string;
  sku?: string | null;
  description?: string | null;
  basePrice: string;
  defaultGstRate: string;
  hsnCode?: string | null;
  unit: string;
  isActive: boolean;
}

export interface Client {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  gstin: string | null;
  state: string | null;
  stateCode: string | null;
  isActive: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    invoices: number;
  };
}

export interface ClientPayload {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  gstin?: string | null;
  state?: string | null;
  stateCode?: string | null;
  isActive?: boolean;
}

export type InvoiceStatus = "DRAFT" | "FINALIZED" | "CANCELLED";
export type BillingMode = "WITH_GST" | "WITHOUT_GST";

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  productId: string | null;
  productName: string;
  description: string | null;
  hsnCode: string | null;
  unit: string;
  quantity: string;
  unitPrice: string;
  gstRate: string;
  taxableAmount: string;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  totalTax: string;
  totalAmount: string;
}

export interface InvoiceSummary {
  id: string;
  billingMode: BillingMode;
  invoiceNumber: string | null;
  invoiceDate: string;
  status: InvoiceStatus;
  businessId: string;
  businessName: string;
  businessLegalName: string;
  businessGstin: string;
  clientId: string | null;
  clientName: string | null;
  clientPhone: string | null;
  clientGstin: string | null;
  subtotal: string;
  totalCgst: string;
  totalSgst: string;
  totalIgst: string;
  totalTax: string;
  hasDiscount: boolean;
  discountLabel: string | null;
  discountAmount: string;
  includeWarranty: boolean;
  warrantyText: string | null;
  totalAmount: string;
  amountInWords: string;
  finalizedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice extends InvoiceSummary {
  businessAddress: string;
  businessState: string;
  businessStateCode: string;
  businessPhone: string | null;
  businessEmail: string | null;
  businessLogo: string | null;
  businessTerms: string | null;
  businessBankName: string | null;
  businessBankAccountNumber: string | null;
  businessBankIfsc: string | null;
  businessBankBranch: string | null;
  businessUpiId: string | null;
  businessSignatoryLabel: string | null;
  clientPhone: string | null;
  clientEmail: string | null;
  clientAddress: string | null;
  clientState: string | null;
  clientStateCode: string | null;
  cgstRate: string;
  sgstRate: string;
  notes: string | null;
  items: InvoiceItem[];
}

export interface InvoiceItemPayload {
  productId?: string | null;
  productName: string;
  description?: string | null;
  hsnCode?: string | null;
  unit: string;
  quantity: string;
  unitPrice: string;
}

export interface CreateInvoicePayload {
  businessId: string;
  billingMode: BillingMode;
  invoiceNumber?: string | null;
  invoiceDate: string;
  status: "DRAFT" | "FINALIZED";
  clientId?: string | null;
  clientName?: string | null;
  clientPhone?: string | null;
  clientEmail?: string | null;
  clientAddress?: string | null;
  clientGstin?: string | null;
  clientState?: string | null;
  clientStateCode?: string | null;
  includeWarranty?: boolean;
  warrantyText?: string | null;
  hasDiscount?: boolean;
  discountLabel?: string | null;
  discountAmount?: string;
  notes?: string | null;
  items: InvoiceItemPayload[];
}

export interface UpdateInvoicePayload {
  invoiceNumber?: string | null;
  invoiceDate?: string;
  clientId?: string | null;
  clientName?: string | null;
  clientPhone?: string | null;
  clientEmail?: string | null;
  clientAddress?: string | null;
  clientGstin?: string | null;
  clientState?: string | null;
  clientStateCode?: string | null;
  includeWarranty?: boolean;
  warrantyText?: string | null;
  hasDiscount?: boolean;
  discountLabel?: string | null;
  discountAmount?: string;
  notes?: string | null;
  items?: InvoiceItemPayload[];
}

export interface MonthlySummaryItem {
  month: string;
  label: string;
  invoiceCount: number;
  totalAmount: string;
}

export interface DashboardSummary {
  business: {
    id: string;
    name: string;
    legalName: string;
    gstin: string;
    invoicePrefix: string;
  } | null;
  totalInvoices: number;
  draftCount: number;
  finalizedCount: number;
  cancelledCount: number;
  totalBilledAmount: string;
  totalCustomers: number;
  totalProducts: number;
  monthlySummary: MonthlySummaryItem[];
  recentInvoices: Array<{
    id: string;
    billingMode: BillingMode;
    invoiceNumber: string | null;
    invoiceDate: string;
    status: InvoiceStatus;
    clientName: string | null;
    totalAmount: string;
  }>;
}
