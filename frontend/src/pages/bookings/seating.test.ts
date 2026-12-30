import { expect, test } from "vitest";
import type { HeldFlight } from "../../api";
import { changePlaces, seatingFor, travellers } from "./seating";

const held = (code: string, ...ids: string[]) =>
  ({ flight: { code }, holds: ids.map((holdId) => ({ holdId })) }) as unknown as HeldFlight;

test("the same passenger gets a seat on the way there and on the way back", () => {
  const seating = seatingFor([held("OUT", "a1", "a2"), held("BACK", "b1")], {});
  expect(seating).toEqual({ OUT: ["a1", "a2"], BACK: ["b1", null] });
  expect(travellers(seating)).toEqual([0, 1]);
});

test("nobody changes seat when another hold ends", () => {
  const before = seatingFor([held("OUT", "a1", "a2", "a3")], {});
  const after = seatingFor([held("OUT", "a2", "a3")], before);
  expect(after).toEqual({ OUT: [null, "a2", "a3"] });
  expect(travellers(after)).toEqual([1, 2]);
  // A new seat goes to the passenger who lost one
  expect(seatingFor([held("OUT", "a2", "a3", "a4")], after)).toEqual({ OUT: ["a4", "a2", "a3"] });
});

test("two passengers change places on one flight only", () => {
  const seating = seatingFor([held("OUT", "a1", "a2"), held("BACK", "b1")], {});
  const changed = changePlaces(seating, "BACK", 1, "b1");
  expect(changed).toEqual({ OUT: ["a1", "a2"], BACK: [null, "b1"] });
  expect(changePlaces(changed, "BACK", 1, null)).toEqual(seating);
});
