import { z } from "zod";

export const PASSWORD_HINT = "At least 8 characters, with at least one digit.";

/** The same rules as PasswordRules.java. The API checks them again. */
export const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  .regex(/[0-9]/, "Add at least one digit.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "This password is too long.");
