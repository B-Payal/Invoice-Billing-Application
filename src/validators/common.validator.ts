import { z } from "zod";

// Structural GSTIN format: 2-digit state code + 10-char PAN + entity code + Z + checksum char
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const STATE_CODE_REGEX = /^[0-9]{2}$/;
export const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;
export const ID_REGEX = /^[a-zA-Z0-9_-]{10,64}$/;
export const DECIMAL_2_REGEX = /^\d+(\.\d{1,2})?$/;

export const idParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(ID_REGEX, "Invalid identifier format"),
});

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email must be at most 254 characters")
  .pipe(z.email("Invalid email address"));

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(GSTIN_REGEX, "Invalid GSTIN format (expected 15-character GSTIN)");

export const stateCodeSchema = z
  .string()
  .trim()
  .regex(STATE_CODE_REGEX, "State code must be exactly 2 digits");

export const phoneSchema = z
  .string()
  .trim()
  .regex(PHONE_REGEX, "Invalid phone number format")
  .refine(
    (value) => value.replace(/\D/g, "").length >= 7,
    "Phone number must contain at least 7 digits"
  );

export function optionalNullableString(maxLength: number) {
  return z.preprocess(
    (val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      if (typeof val === "string") {
        const trimmed = val.trim();
        return trimmed === "" ? null : trimmed;
      }
      return val;
    },
    z.string().max(maxLength, `Must be at most ${maxLength} characters`).nullable().optional()
  );
}

export function optionalNullableValidated<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === "string") {
      const trimmed = val.trim();
      return trimmed === "" ? null : trimmed;
    }
    return val;
  }, schema.nullable().optional());
}

export const positiveMoneySchema = z
  .preprocess(
    (val) => (typeof val === "number" ? String(val) : typeof val === "string" ? val.trim() : val),
    z
      .string()
      .regex(DECIMAL_2_REGEX, "Must be a valid number with at most 2 decimal places")
      .refine((val) => Number(val) > 0, "Value must be greater than zero")
      .refine((val) => Number(val) <= 9999999999.99, "Value exceeds maximum allowed amount")
  );

export const gstRateSchema = z
  .preprocess(
    (val) => (typeof val === "number" ? String(val) : typeof val === "string" ? val.trim() : val),
    z
      .string()
      .regex(DECIMAL_2_REGEX, "Must be a valid percentage with at most 2 decimal places")
      .refine((val) => {
        const num = Number(val);
        return num >= 0 && num <= 100;
      }, "GST rate must be between 0 and 100")
  );

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
});

export type IdParam = z.infer<typeof idParamSchema>;
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
