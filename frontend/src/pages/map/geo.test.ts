import { expect, test } from "vitest";
import { distanceKm, onRoute, routeLine } from "./geo";

const athens = { latitude: 37.9364, longitude: 23.9445 };
const thessaloniki = { latitude: 40.5197, longitude: 22.9709 };
const london = { latitude: 51.47, longitude: -0.4543 };
const losAngeles = { latitude: 33.9425, longitude: -118.408 };
const sydney = { latitude: -33.9461, longitude: 151.177 };

test("knows how far two cities are", () => {
  expect(Math.round(distanceKm(athens, thessaloniki))).toBe(299);
  expect(Math.round(distanceKm(athens, london) / 10)).toBe(243);
  expect(distanceKm(athens, athens)).toBe(0);
});

test("the route starts and ends at its airports", () => {
  const line = routeLine(athens, london);
  expect(line[0]?.[0]).toBeCloseTo(athens.longitude);
  expect(line[0]?.[1]).toBeCloseTo(athens.latitude);
  expect(line.at(-1)?.[0]).toBeCloseTo(london.longitude);
  expect(line.at(-1)?.[1]).toBeCloseTo(london.latitude);
  expect(routeLine(athens, athens)[7]).toEqual([athens.longitude, athens.latitude]);
});

test("the shortest way to California passes near Greenland", () => {
  expect(Math.max(...routeLine(athens, losAngeles).map(([, latitude]) => latitude))).toBeGreaterThan(62);
});

test("a route over the Pacific does not jump", () => {
  const line = routeLine(sydney, losAngeles).map(([longitude]) => longitude);
  for (const [index, longitude] of line.slice(1).entries()) {
    expect(Math.abs(longitude - line[index]!)).toBeLessThan(5);
  }
});

test("the plane looks where it flies", () => {
  const east = { ...athens, longitude: 60 };
  // Up at the start, level in the middle and down at the end
  expect(onRoute(athens, east, 0).angle).toBeLessThan(-5);
  expect(onRoute(athens, east, 0.5).angle).toBeCloseTo(0);
  expect(onRoute(athens, east, 1).angle).toBeGreaterThan(5);
  expect(Math.abs(onRoute(east, athens, 0.5).angle)).toBeCloseTo(180);
});
