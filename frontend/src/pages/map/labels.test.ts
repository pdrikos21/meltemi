import { expect, test } from "vitest";
import { placeNames } from "./labels";

const spot = (code: string, x: number, y: number) => ({ code, x, y, name: "Athens" });

test("names that would cover each other move aside or wait", () => {
  const sides = placeNames([
    spot("FIRST", 300, 100),
    // Its name fits only on the other side
    spot("LEFT", 270, 105),
    // Between two names
    spot("NONE", 285, 118),
    spot("FAR", 300, 300),
    // The map ends beside it
    spot("EDGE", 495, 200),
  ], 500);
  expect(Object.fromEntries(sides)).toEqual({ FIRST: "right", LEFT: "left", FAR: "right", EDGE: "left" });
});
