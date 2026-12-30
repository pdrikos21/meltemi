import { z } from "zod";
import { parseCents } from "./format";
import { words } from "./language";

/** Text of a price field to cents. The API checks the limits again. */
export const priceInCents = z.string().transform((text, context) => {
  const cents = parseCents(text);
  if (cents === null || cents <= 0 || cents > 1_000_000) {
    context.addIssue({ code: "custom", message: words("Enter a price like 69 or 69.50, up to 10000.") });
    return z.NEVER;
  }
  return cents;
});
