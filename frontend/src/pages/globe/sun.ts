import type { Point } from "../map/geo";

const DAY_MS = 86_400_000;
/** Noon of the first day of 2000, from which astronomers count */
const START = Date.UTC(2000, 0, 1, 12);
/** The air bends the light, and the sun is not a point, so it rises a little before its centre does */
const RISE = -0.83;
/** Below this height of the sun the sky is dark */
const DARK = -6;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (angle: number) => (angle * 180) / Math.PI;

/**
 * The place on the earth that has the sun exactly above it.
 *
 * <p>These are the short formulas of the Astronomical Almanac. They are right to about a hundredth of a degree, which
 * is much less than a dot on the globe.
 */
export function sunOver(time: number): Point {
  const days = (time - START) / DAY_MS;
  const longitude = 280.46 + 0.9856474 * days;
  const anomaly = radians(357.528 + 0.9856003 * days);
  // Where the sun stands on its yearly way, and how much the axis of the earth is tilted against it
  const way = radians(longitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly));
  const tilt = radians(23.439 - 0.0000004 * days);
  const fromSpring = degrees(Math.atan2(Math.cos(tilt) * Math.sin(way), Math.cos(way)));
  const turned = 280.46062 + 360.98564737 * days;
  const over = (((fromSpring - turned) % 360) + 540) % 360;
  return [over - 180, degrees(Math.asin(Math.sin(tilt) * Math.sin(way)))];
}

type Place = { latitude: number; longitude: number };

/** How high the sun stands over a place, in degrees. Below 0 it is under the horizon. */
export function sunHeight({ latitude, longitude }: Place, time: number): number {
  const [over, declination] = sunOver(time);
  const [here, there] = [radians(latitude), radians(declination)];
  return degrees(
    Math.asin(
      Math.sin(here) * Math.sin(there) + Math.cos(here) * Math.cos(there) * Math.cos(radians(longitude - over)),
    ),
  );
}

export type Light = "DAY" | "DUSK" | "NIGHT" | "DAWN";

export function lightAt(place: Place, time: number): Light {
  const height = sunHeight(place, time);
  if (height > RISE) return "DAY";
  if (height < DARK) return "NIGHT";
  return sunHeight(place, time + 60_000) > height ? "DAWN" : "DUSK";
}
