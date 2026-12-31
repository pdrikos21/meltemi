import { expect, test } from "vitest";
import { boardText, turning } from "./letters";

test("a board has only capital letters without accents, and a fixed number of places", () => {
  expect(boardText("Z\u00fcrich", 8)).toBe("ZURICH  ");
  expect(boardText("Θεσσαλονίκης", 14)).toBe("ΘΕΣΣΑΛΟΝΙΚΗΣ  ");
  expect(boardText("Rio de Janeiro", 6)).toBe("RIO DE");
});

test("the places turn forward to their letter and stop from left to right", () => {
  expect(turning("     ", "LYON ", 0)).toBe("GTIH ");
  expect(turning("     ", "LYON ", 5)).toBe("LYNM ");
  expect(turning("     ", "LYON ", 6)).toBe("LYON ");
});

test("only what changes moves", () => {
  expect(turning("GATE 1", "GATE 2", 0)).toMatch(/^GATE [^12]$/);
  expect(turning("B7", "B7", 0)).toBe("B7");
});
