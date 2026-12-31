import { BillingMode, InvoiceStatus } from "@prisma/client";
import { z } from "zod";
import {
  emailSchema,
  gstinSchema,
  ID_REGEX,
  optionalNullableString,
  optionalNullableValidated,
  paginationQuerySchema,
  phoneSchema,
  positiveMoneySchema,
  stateCodeSchema,
} from "./common.validator.js";

const DECIMAL_2_REGEX = /^\d+(\.\d{1,2})?$/;
const DECIMAL_3_REGEX = /^\d+(\.\d{1,3})?$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const nonNegativeMoneySchema = z.preprocess(
  (val) =>
    val === undefined || val === null || val === ""
      ? undefined
      : typeof val === "number"
        ? String(val)
        : typeof val === "string"
          ? val.trim()
          : val,
  z
    .string()
    .regex(
      DECIMAL_2_REGEX,
      "Must be a valid non-negative amount with at most 2 decimal places"
    )
    .refine(
      (val) => Number(val) <= 9999999999.99,
      "Value exceeds maximum allowed amount"
    )
    .optional()
);

const positiveQuantitySchema = z.preprocess(
  (val) =>
    typeof val === "number"
      ? String(val)
      : typeof val === "string"
        ? val.trim()
        : val,
  z
    .string()
    .regex(
      DECIMAL_3_REGEX,
      "Quantity must be a valid number with at most 3 decimal places"
    )
    .refine((val) => Number(val) > 0, "Quantity must be greater than zero")
    .refine(
      (val) => Number(val) <= 999999999.999,
      "Quantity exceeds maximum allowed value"
    )
);

const invoiceDateSchema = z
  .string()
  .trim()
  .refine(
    (val) => ISO_DATE_REGEX.test(val) || !Number.isNaN(Date.parse(val)),
    "Invalid invoice date"
  )
  .transform((val) => {
    if (ISO_DATE_REGEX.test(val)) {
      return new Date(`${val}T00:00:00.000Z`);
    }
    return new Date(val);
  });

const invoiceNumberSchema = optionalNullableValidated(
  z
    .string()
    .trim()
    .min(1, "Serial number cannot be blank")
    .max(50, "Serial number must be at most 50 characters")
);

export const invoiceItemInputSchema = z.object({
  productId: optionalNullableValidated(
    z.string().trim().regex(ID_REGEX, "Invalid product identifier")
  ),
  productName: z
    .string()
    .trim()
    .min(1, "Item description is required")
    .max(160, "Item description must be at most 160 characters"),
  description: optionalNullableString(500),
  hsnCode: optionalNullableString(20),
  unit: z.string().trim().min(1, "Unit is required").max(30).default("piece"),
  quantity: positiveQuantitySchema,
  unitPrice: positiveMoneySchema,
});

const invoiceClientFields = {
  clientId: optionalNullableValidated(
    z.string().trim().regex(ID_REGEX, "Invalid client identifier")
  ),
  clientName: optionalNullableString(160),
  clientPhone: optionalNullableValidated(phoneSchema),
  clientEmail: optionalNullableValidated(emailSchema),
  clientAddress: optionalNullableString(500),
  clientGstin: optionalNullableValidated(gstinSchema),
  clientState: optionalNullableString(100),
  clientStateCode: optionalNullableValidated(stateCodeSchema),
};

const receiptOptionFields = {
  includeWarranty: z.boolean().optional(),
  warrantyText: optionalNullableString(200),
  hasDiscount: z.boolean().optional(),
  discountLabel: optionalNullableString(120),
  discountAmount: nonNegativeMoneySchema,
};

export const createInvoiceSchema = z
  .object({
    businessId: z
      .string()
      .trim()
      .regex(ID_REGEX, "Invalid business identifier"),
    billingMode: z.enum(BillingMode).default("WITH_GST"),
    invoiceNumber: invoiceNumberSchema,
    invoiceDate: invoiceDateSchema,
    status: z.enum(["DRAFT", "FINALIZED"]).default("DRAFT"),
    ...invoiceClientFields,
    ...receiptOptionFields,
    notes: optionalNullableString(1000),
    items: z
      .array(invoiceItemInputSchema)
      .min(1, "At least one item is required")
      .max(100, "Maximum 100 items allowed per document"),
  })
  .superRefine((data, ctx) => {
    if (data.status === "FINALIZED") {
      if (!data.invoiceNumber) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["invoiceNumber"],
          message:
            data.billingMode === "WITH_GST"
              ? "Invoice serial number is required to finalize"
              : "Receipt number is required to finalize",
        });
      }
      if (!data.clientId && !data.clientName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["clientName"],
          message: "Customer name is required to finalize",
        });
      }
    }

    if (data.billingMode === "WITHOUT_GST" && data.hasDiscount) {
      if (
        data.discountAmount === undefined ||
        Number(data.discountAmount) <= 0
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["discountAmount"],
          message: "Enter a discount amount greater than zero",
        });
      }
    }
  });

export const updateInvoiceSchema = z
  .object({
    invoiceNumber: invoiceNumberSchema,
    invoiceDate: invoiceDateSchema.optional(),
    ...invoiceClientFields,
    ...receiptOptionFields,
    notes: optionalNullableString(1000),
    items: z
      .array(invoiceItemInputSchema)
      .min(1, "At least one item is required")
      .max(100, "Maximum 100 items allowed per document")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const finalizeInvoiceSchema = z
  .object({
    invoiceNumber: invoiceNumberSchema,
    invoiceDate: invoiceDateSchema.optional(),
  })
  .optional()
  .default({});

export const cancelInvoiceSchema = z
  .object({
    reason: optionalNullableString(500),
  })
  .optional()
  .default({});

export const listInvoicesQuerySchema = paginationQuerySchema.extend({
  businessId: z
    .string()
    .trim()
    .regex(ID_REGEX, "Invalid business identifier")
    .optional(),
  billingMode: z.enum(BillingMode).optional(),
  status: z.enum(InvoiceStatus).optional(),
  fromDate: z
    .string()
    .trim()
    .regex(ISO_DATE_REGEX, "fromDate must be YYYY-MM-DD")
    .optional(),
  toDate: z
    .string()
    .trim()
    .regex(ISO_DATE_REGEX, "toDate must be YYYY-MM-DD")
    .optional(),
});

export const dashboardQuerySchema = z.object({
  businessId: z
    .string()
    .trim()
    .regex(ID_REGEX, "Invalid business identifier")
    .optional(),
});

export type InvoiceItemInputDto = z.infer<typeof invoiceItemInputSchema>;
export type CreateInvoiceDto = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceDto = z.infer<typeof updateInvoiceSchema>;
export type FinalizeInvoiceDto = z.infer<typeof finalizeInvoiceSchema>;
export type CancelInvoiceDto = z.infer<typeof cancelInvoiceSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
