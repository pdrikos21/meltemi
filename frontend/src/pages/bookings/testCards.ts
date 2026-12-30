import { z } from "zod";
import { words } from "../../language";

/** The same cards as TestCard.java. */
export const TEST_CARDS = [
  { number: "4242 4242 4242 4242", result: words("Pays") },
  { number: "4000 0000 0000 0002", result: words("Is declined") },
  { number: "4000 0000 0000 9995", result: words("Has no money") },
];

export const digits = (number: string) => number.replaceAll(" ", "");
export const sameCard = (one: string, other: string) => digits(one) === digits(other);

/** Refuses every other number here in the browser, so a real card typed by mistake is never sent anywhere. */
export const testCard = z
  .string()
  .transform(digits)
  .refine((number) => TEST_CARDS.some((card) => sameCard(card.number, number)), words("Use one of the test cards."));
