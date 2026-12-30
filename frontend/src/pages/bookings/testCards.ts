import { z } from "zod";

/** The same cards as TestCard.java. */
export const TEST_CARDS = [
  { number: "4242 4242 4242 4242", result: "Pays" },
  { number: "4000 0000 0000 0002", result: "Is declined" },
  { number: "4000 0000 0000 9995", result: "Has no money" },
];

export const digits = (number: string) => number.replaceAll(" ", "");
export const sameCard = (one: string, other: string) => digits(one) === digits(other);

/** Refuses every other number here in the browser, so a real card typed by mistake is never sent anywhere. */
export const testCard = z
  .string()
  .transform(digits)
  .refine((number) => TEST_CARDS.some((card) => sameCard(card.number, number)), "Use one of the test cards.");
