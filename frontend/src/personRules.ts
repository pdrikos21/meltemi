import { z } from "zod";
import { words } from "./language";

/** The same rules as RegisterRequest.java and Passenger.java. */
export const fullName = z.string().trim().min(1, words("Enter the full name.")).max(100, words("Use up to 100 characters."));
export const passport = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}[0-9]{7}$/, words("Use two Latin letters and seven digits, like AB1234567."));

export const PASSPORT_HINT = words("This is a demo. Use a made-up number, like AB1234567.");
