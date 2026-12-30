import { z } from "zod";
import { words } from "./language";

export const PASSWORD_HINT = words("At least 8 characters, with at least one digit.");

/** The same rules as PasswordRules.java. The API checks them again. */
export const newPassword = z
  .string()
  .min(8, words("Use at least 8 characters."))
  .regex(/[0-9]/, words("Add at least one digit."))
  .refine((value) => new TextEncoder().encode(value).length <= 72, words("This password is too long."));
