import { expect, test } from "vitest";
import type { Seat } from "../../api";
import { layoutOf, placeOf, seatAfterKey, SINGLE_AISLE, toRows, TWIN_AISLE } from "./seatPlan";

const seats = (...numbers: string[]) => numbers.map((number): Seat => ({ number, status: "FREE" }));
const row = (number: number, letters: string) => [...letters].map((letter) => `${number}${letter}`);

test("the seats show which aircraft it is", () => {
  expect(layoutOf(seats(...row(1, "ABCDEF")))).toBe(SINGLE_AISLE);
  expect(layoutOf(seats(...row(1, "ACDEGHJK")))).toBe(TWIN_AISLE);
});

test("a letter means the same place in both aircraft", () => {
  for (const { blocks } of [SINGLE_AISLE, TWIN_AISLE]) {
    const places = blocks.map((block) => block.map((letter) => placeOf(`1${letter}`)));
    expect(places[0]?.[0]).toBe("window");
    expect(places.at(-1)?.at(-1)).toBe("window");
    // The seats on both sides of every aisle
    for (let aisle = 1; aisle < places.length; aisle++) {
      expect([places[aisle - 1]?.at(-1), places[aisle]?.[0]]).toEqual(["aisle", "aisle"]);
    }
  }
});

test("the arrow keys cross both aisles and find the short last row", () => {
  const rows = toRows(seats(...row(37, "ACDEGHJK"), ...row(38, "ACJK")));
  expect(seatAfterKey(rows, "37C", "ArrowRight")).toBe("37D");
  expect(seatAfterKey(rows, "37H", "ArrowRight")).toBe("37J");
  expect(seatAfterKey(rows, "37E", "ArrowDown")).toBe("38C");
  expect(seatAfterKey(rows, "37G", "ArrowDown")).toBe("38J");
});
