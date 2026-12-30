import { z } from "zod";

export const searchSchema = z
  .object({
    from: z.string().min(1, "Choose an airport."),
    to: z.string().min(1, "Choose an airport."),
    date: z.iso.date("Choose a date."),
  })
  .refine((search) => search.from !== search.to, { path: ["to"], message: "Choose a different airport." });
