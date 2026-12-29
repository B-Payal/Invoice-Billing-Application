import { z } from "zod";
import {
  emailSchema,
  gstinSchema,
  optionalNullableString,
  optionalNullableValidated,
  paginationQuerySchema,
  phoneSchema,
  stateCodeSchema,
} from "./common.validator.js";

const clientFields = {
  name: z.string().trim().min(1, "Client name is required").max(160),
  phone: optionalNullableValidated(phoneSchema),
  email: optionalNullableValidated(emailSchema),
  address: optionalNullableString(500),
  gstin: optionalNullableValidated(gstinSchema),
  state: optionalNullableString(100),
  stateCode: optionalNullableValidated(stateCodeSchema),
  isActive: z.boolean(),
};

export const createClientSchema = z.object({
  ...clientFields,
  isActive: clientFields.isActive.default(true),
});

export const updateClientSchema = z
  .object(clientFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const listClientsQuerySchema = paginationQuerySchema.extend({
  isActive: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
});

export type CreateClientDto = z.infer<typeof createClientSchema>;
export type UpdateClientDto = z.infer<typeof updateClientSchema>;
export type ListClientsQuery = z.infer<typeof listClientsQuerySchema>;
