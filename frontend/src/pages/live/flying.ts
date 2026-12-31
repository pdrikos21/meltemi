import type { Airport, FlightCourse, Stage } from "../../api";
import { distanceKm } from "../map/geo";

/** Where an aircraft is. The numbers are calculated, because these flights exist only here. */
export type Flying = {
  /** 0 at the origin and 1 at the destination */
  part: number;
  altitudeM: number;
  speedKmh: number;
  remainingKm: number;
};

const HIGHEST_M = 11_000;
/** How fast an aircraft takes off and lands, as a part of its fastest speed */
const SLOW = 0.35;

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Moves a flight along its route at a moment of the airline.
 *
 * <p>The speed grows until the end of the climb and falls from the beginning of the descent. The way is the sum of the
 * speed, so the aircraft reaches its airport exactly when it lands, whatever the distance is.
 */
export function flyingAt(starts: FlightCourse["starts"], from: Airport, to: Airport, time: number): Flying {
  const at = (stage: keyof FlightCourse["starts"]) => Date.parse(starts[stage]);
  const [takeoff, cruise, descent, landing] = [at("TAKEOFF"), at("CRUISING"), at("DESCENDING"), at("LANDED")];
  const now = between(time, takeoff, landing);
  const [climbing, descending] = [cruise - takeoff, landing - descent];

  const climbed = between((now - takeoff) / climbing, 0, 1);
  const descended = between((now - descent) / descending, 0, 1);
  const pace = descended > 0 ? 1 - (1 - SLOW) * descended : SLOW + (1 - SLOW) * climbed;
  // The way of each part in milliseconds at the fastest speed
  const wayUp = climbing * climbed * (SLOW + ((1 - SLOW) * climbed) / 2);
  const wayDown = descending * descended * (1 - ((1 - SLOW) * descended) / 2);
  const way = wayUp + between(now - cruise, 0, descent - cruise) + wayDown;
  const wholeWay = ((climbing + descending) * (1 + SLOW)) / 2 + descent - cruise;

  const distance = distanceKm(from, to);
  const part = way / wholeWay;
  // A short hop does not climb as high as a long flight
  const highest = Math.min(HIGHEST_M, 4_000 + 14 * distance);
  const lift = descended > 0 ? 1 - descended : climbed;
  return {
    part,
    altitudeM: highest * lift * lift * (3 - 2 * lift),
    speedKmh: (distance / (wholeWay / 3_600_000)) * pace,
    remainingKm: distance * (1 - part),
  };
}

const IN_THE_AIR: readonly Stage[] = ["TAKEOFF", "CLIMBING", "CRUISING", "DESCENDING"];
export const isInTheAir = (stage: Stage) => IN_THE_AIR.includes(stage);
