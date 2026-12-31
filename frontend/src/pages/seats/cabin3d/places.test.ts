import { expect, test } from "vitest";
import type { Seat } from "../../../api";
import { planCabin } from "./places";

/** The rows behind the exits have more legroom, and only that tells the cabin where its exits are. */
const row = (number: number, letters: string) =>
  [...letters].map(
    (letter): Seat => ({ number: `${number}${letter}`, status: "FREE", extraCents: number === 14 || number === 26 ? 1800 : 0 }),
  );
const rows = (count: number, letters: string) => Array.from({ length: count }, (_, index) => row(index + 1, letters)).flat();

test("the seats stand in the cabin like on the flat map", () => {
  const plan = planCabin([...rows(36, "ABCDEF"), ...row(37, "ABEF")]);
  const at = (seat: string) => plan.places.find((place) => place.seat === seat)!;
  expect(plan.places).toHaveLength(220);
  // A is on the left, and both sides are equally far from the middle
  expect(at("1A").x).toBeLessThan(at("1C").x);
  expect(at("1A").x).toBeCloseTo(-at("1F").x);
  expect(plan.aisles).toHaveLength(1);
  expect(plan.aisles[0]).toBeCloseTo(0);
  // The front of the plane is far away, and the last row has no C and D
  expect(at("1A").z).toBeLessThan(at("2A").z);
  expect(at("37B").x).toBeCloseTo(at("36B").x);
  expect(at("37E").x).toBeCloseTo(at("36E").x);
});

test("a row beside an emergency exit has more room in front of it", () => {
  const { rows: placed, exits } = planCabin(rows(36, "ABCDEF"));
  const room = (number: number) => placed[number - 1]!.z - placed[number - 2]!.z;
  expect(room(14)).toBeGreaterThan(room(13) + 0.3);
  expect(room(26)).toBeCloseTo(room(14));
  expect(exits).toHaveLength(2);
});

test("the large cabin has two aisles", () => {
  const plan = planCabin([...rows(37, "ACDEGHJK"), ...row(38, "ACJK")]);
  expect(plan.places).toHaveLength(300);
  expect(plan.aisles).toHaveLength(2);
  expect(plan.aisles[0]).toBeCloseTo(-plan.aisles[1]!);
  // Nobody sits in an aisle or in a wall
  for (const { x, seat } of plan.places) {
    for (const aisle of plan.aisles) expect(Math.abs(x - aisle), seat).toBeGreaterThan(plan.aisleWidth / 2);
    expect(Math.abs(x), seat).toBeLessThan(plan.halfWidth);
  }
});
