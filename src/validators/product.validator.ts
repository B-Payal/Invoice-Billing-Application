import { z } from "zod";
import {
  gstRateSchema,
  optionalNullableString,
  paginationQuerySchema,
  positiveMoneySchema,
} from "./common.validator.js";

const productFields = {
  name: z.string().trim().min(1, "Product name is required").max(160),
  sku: optionalNullableString(64),
  description: optionalNullableString(1000),
  basePrice: positiveMoneySchema,
  defaultGstRate: gstRateSchema,
  hsnCode: optionalNullableString(20),
  unit: z.string().trim().min(1, "Unit is required").max(30),
  isActive: z.boolean(),
};

export const createProductSchema = z.object({
  ...productFields,
  defaultGstRate: productFields.defaultGstRate.default("18"),
  unit: productFields.unit.default("piece"),
  isActive: productFields.isActive.default(true),
});

// Explicit partial without defaults so omitted fields are never overwritten on PATCH.
export const updateProductSchema = z
  .object(productFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const listProductsQuerySchema = paginationQuerySchema.extend({
  isActive: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
});

export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
