import { z } from "zod";
import { words } from "../language";

export const searchSchema = z
  .object({
    from: z.string().min(1, words("Choose an airport.")),
    to: z.string().min(1, words("Choose an airport.")),
    date: z.iso.date(words("Choose a date.")),
    back: z.union([z.literal(""), z.iso.date(words("Choose a date."))]),
  })
  .refine((search) => search.from !== search.to, { path: ["to"], message: words("Choose a different airport.") })
  // Dates like 2099-08-13 have the same order as texts
  .refine((search) => !search.back || search.back >= search.date, {
    path: ["back"],
    message: words("Choose the day of the first flight, or a later one."),
  });

/** The address of a search, without the parts that are empty. */
export function searchParams({ from, to, date, back }: z.infer<typeof searchSchema>): URLSearchParams {
  return new URLSearchParams({ from, to, date, ...(back && { back }) });
}
