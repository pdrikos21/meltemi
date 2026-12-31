import { expect, test } from "vitest";
import { lightAt, sunHeight, sunOver } from "./sun";

const athens = { latitude: 37.9838, longitude: 23.7275 };
const reykjavik = { latitude: 64.1466, longitude: -21.9426 };
const at = (moment: string) => Date.parse(moment);

test("the sun stands over the tropics on the longest days and over the equator in spring", () => {
  expect(sunOver(at("2026-06-21T12:00:00Z"))[1]).toBeCloseTo(23.44, 1);
  expect(sunOver(at("2026-12-21T12:00:00Z"))[1]).toBeCloseTo(-23.44, 1);
  // The moment of the equinox in the tables of the year 2026
  expect(sunOver(at("2026-03-20T14:46:00Z"))[1]).toBeCloseTo(0, 1);
});

test("the sun moves to the west and is over Greenwich around noon", () => {
  // In the beginning of November the sun is 16 minutes early, which is 4 degrees
  expect(sunOver(at("2026-11-03T12:00:00Z"))[0]).toBeCloseTo(-4.1, 0);
  const [morning] = sunOver(at("2026-11-03T06:00:00Z"));
  expect(morning).toBeCloseTo(85.9, 0);
  for (let hour = 0; hour < 48; hour++) {
    const [longitude] = sunOver(at("2026-01-01T00:30:00Z") + hour * 3_600_000);
    expect(Math.abs(longitude)).toBeLessThanOrEqual(180);
  }
});

test("a day in Athens goes from night over dawn to day and back", () => {
  // The sun rises at 07:41 and sets at 17:15 on the last day of the year
  expect(lightAt(athens, at("2026-12-31T04:30:00Z"))).toBe("NIGHT");
  expect(lightAt(athens, at("2026-12-31T05:30:00Z"))).toBe("DAWN");
  expect(lightAt(athens, at("2026-12-31T05:45:00Z"))).toBe("DAY");
  expect(lightAt(athens, at("2026-12-31T15:10:00Z"))).toBe("DAY");
  expect(lightAt(athens, at("2026-12-31T15:25:00Z"))).toBe("DUSK");
  expect(lightAt(athens, at("2026-12-31T16:00:00Z"))).toBe("NIGHT");
});

test("around midsummer it does not get dark in Iceland", () => {
  expect(lightAt(reykjavik, at("2026-06-21T01:30:00Z"))).not.toBe("NIGHT");
  expect(sunHeight(reykjavik, at("2026-12-21T13:30:00Z"))).toBeLessThan(3);
});
