import { expect, test } from "vitest";
import { daylight } from "./daylight";

test("the light outside follows the hour of the departure", () => {
  const [noon, evening, midnight] = [daylight(13), daylight(19), daylight(23.5)];
  expect(noon.night).toBe(0);
  expect(evening.night).toBe(0);
  expect(midnight.night).toBe(1);
  // The sun is high at noon and stands on the clouds in the evening
  expect(noon.direction.y).toBeGreaterThan(0.7);
  expect(evening.direction.y).toBeLessThan(0.2);
  expect(evening.horizon.r).toBeGreaterThan(evening.horizon.b);
  expect(noon.horizon.b).toBeGreaterThan(noon.horizon.r);
  // Early in the morning it is as dark as late in the evening
  expect(daylight(4).top.getHex()).toBe(midnight.top.getHex());
});
