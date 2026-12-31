import { expect, test } from "vitest";
import { placeOf } from "./CabinPicture";

test("every seat of the cabin has a place of its own", () => {
  const places = Array.from({ length: 220 }, (_, index) => placeOf(index));

  expect(new Set(places.map(({ x, y }) => `${x} ${y}`)).size).toBe(220);
  expect(places[0]).toEqual({ x: 0, y: 0 });
  // 1D is on the other side of the aisle
  expect(places[3]).toEqual({ x: 0, y: 38 });
  // The last seat is 37F, because row 37 has no C and no D
  expect(places[219]).toEqual({ x: 360, y: 58 });
});
