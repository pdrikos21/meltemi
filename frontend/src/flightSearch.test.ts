import { expect, test } from "vitest";
import { matches } from "./flightSearch";

const flight = ["AT27081310", "SKG Thessaloniki \u0398\u03b5\u03c3\u03c3\u03b1\u03bb\u03bf\u03bd\u03af\u03ba\u03b7"];

test.each([
  "",
  "  ",
  "skg",
  "thess",
  "THESSALONIKI at2708",
  // Without the accent, and in capital letters
  "\u03b8\u03b5\u03c3\u03c3\u03b1\u03bb\u03bf\u03bd\u03b9\u03ba\u03b7",
  "\u0398\u0395\u03a3\u03a3\u0391\u039b\u039f\u039d\u0399\u039a\u0397",
])("%j finds the flight", (question) => {
  expect(matches(question, flight)).toBe(true);
});

test.each(["rome", "thess rome", "BA2"])("%j finds something else", (question) => {
  expect(matches(question, flight)).toBe(false);
});

test("the last letter of a Greek word does not matter", () => {
  // Rhodes, once with the letter for the end of a word and once with the usual one
  expect(matches("\u03c1\u03bf\u03b4\u03bf\u03c3", ["\u03a1\u03cc\u03b4\u03bf\u03c2"])).toBe(true);
});
