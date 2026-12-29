import { z } from "zod";
import {
  emailSchema,
  gstinSchema,
  optionalNullableString,
  optionalNullableValidated,
  phoneSchema,
  stateCodeSchema,
} from "./common.validator.js";

export const createBusinessSchema = z.object({
  name: z.string().trim().min(1, "Business name is required").max(120),
  legalName: z.string().trim().min(1, "Legal name is required").max(200),
  gstin: gstinSchema,
  address: z.string().trim().min(1, "Address is required").max(500),
  state: z.string().trim().min(1, "State is required").max(100),
  stateCode: stateCodeSchema,
  phone: optionalNullableValidated(phoneSchema),
  email: optionalNullableValidated(emailSchema),
  logo: optionalNullableValidated(
    z
      .string()
      .trim()
      .max(500, "Logo URL must be at most 500 characters")
      .refine(
        (val) => /^https?:\/\//i.test(val) || val.startsWith("/"),
        "Logo must be a valid HTTP(S) URL or relative path"
      )
  ),
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, "Invoice prefix is required")
    .max(15, "Invoice prefix must be at most 15 characters")
    .regex(
      /^[A-Z0-9][A-Z0-9\-/]*$/,
      "Invoice prefix may contain only letters, numbers, hyphens, and slashes"
    ),
  termsAndConditions: optionalNullableString(2000),
  bankName: optionalNullableString(120),
  bankAccountNumber: optionalNullableString(40),
  bankIfsc: optionalNullableValidated(
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code format")
  ),
  bankBranch: optionalNullableString(120),
  upiId: optionalNullableString(100),
  signatoryLabel: optionalNullableString(80),
});

export const updateBusinessSchema = createBusinessSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export type CreateBusinessDto = z.infer<typeof createBusinessSchema>;
export type UpdateBusinessDto = z.infer<typeof updateBusinessSchema>;
