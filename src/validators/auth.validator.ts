import { z } from "zod";
import { emailSchema } from "./common.validator.js";

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Password is required")
    .max(72, "Password must be at most 72 characters"),
});

export type LoginDto = z.infer<typeof loginSchema>;
