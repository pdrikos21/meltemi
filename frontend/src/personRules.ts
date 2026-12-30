import { z } from "zod";

/** The same rules as RegisterRequest.java and Passenger.java. */
export const fullName = z.string().trim().min(1, "Enter the full name.").max(100, "Use up to 100 characters.");
export const passport = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}[0-9]{7}$/, "Use two Latin letters and seven digits, like AB1234567.");

export const PASSPORT_HINT = "This is a demo. Use a made-up number, like AB1234567.";
