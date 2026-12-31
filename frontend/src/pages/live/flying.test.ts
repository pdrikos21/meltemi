import { expect, test } from "vitest";
import type { Airport } from "../../api";
import { flyingAt } from "./flying";

const place = (code: string, latitude: number, longitude: number): Airport => ({
  code,
  city: code,
  area: "EUROPE",
  latitude,
  longitude,
  timeZone: "Europe/Athens",
});
const athens = place("ATH", 37.9364, 23.9445);
const thessaloniki = place("SKG", 40.5197, 22.9709);
const sydney = place("SYD", -33.9461, 151.177);

const NOON = Date.parse("2027-08-13T12:00:00Z");
const minute = (minutes: number) => NOON + minutes * 60_000;
const moment = (minutes: number) => new Date(minute(minutes)).toISOString();

/** The moments of a flight that takes off at noon, climbs for 20 minutes and descends for 25. */
const course = (air: number, climb = 20, descent = 25) => ({
  CHECK_IN_OPEN: moment(-1450),
  BOARDING: moment(-50),
  GATE_CLOSED: moment(-25),
  PUSHBACK: moment(-10),
  TAXIING: moment(-6),
  TAKEOFF: moment(0),
  CLIMBING: moment(1),
  CRUISING: moment(climb),
  DESCENDING: moment(air - descent),
  LANDED: moment(air),
  ARRIVED: moment(air + 5),
  COMPLETED: moment(air + 35),
});

test("an aircraft stands at its airport before the take-off and after the landing", () => {
  const starts = course(1075);
  expect(flyingAt(starts, athens, sydney, minute(-30))).toMatchObject({ part: 0, altitudeM: 0 });
  const landed = flyingAt(starts, athens, sydney, minute(2000));
  expect(landed.part).toBeCloseTo(1, 10);
  expect(landed.altitudeM).toBe(0);
  expect(landed.remainingKm).toBeCloseTo(0, 6);
});

test("it never flies backwards and never jumps", () => {
  const starts = course(40, 13, 13);
  let before = flyingAt(starts, athens, thessaloniki, minute(0));
  for (let seconds = 10; seconds <= 40 * 60; seconds += 10) {
    const now = flyingAt(starts, athens, thessaloniki, NOON + seconds * 1000);
    expect(now.part).toBeGreaterThan(before.part);
    // The way of ten seconds is the speed of ten seconds
    const km = before.remainingKm - now.remainingKm;
    expect(km).toBeCloseTo((((now.speedKmh + before.speedKmh) / 2) * 10) / 3600, 1);
    before = now;
  }
});

test("a long flight is as high and as fast as a real one", () => {
  const { altitudeM, speedKmh, part } = flyingAt(course(1075), athens, sydney, minute(537));
  expect(altitudeM).toBe(11_000);
  expect(speedKmh).toBeGreaterThan(820);
  expect(speedKmh).toBeLessThan(920);
  expect(part).toBeCloseTo(0.5, 1);
  // A short one stays lower
  expect(flyingAt(course(40, 13, 13), athens, thessaloniki, minute(20)).altitudeM).toBeLessThan(9_000);
});
