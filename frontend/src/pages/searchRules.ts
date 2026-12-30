import { z } from "zod";
import { words } from "../language";

export const searchSchema = z
  .object({
    from: z.string().min(1, words("Choose an airport.")),
    to: z.string().min(1, words("Choose an airport.")),
    date: z.iso.date(words("Choose a date.")),
  })
  .refine((search) => search.from !== search.to, { path: ["to"], message: words("Choose a different airport.") });
