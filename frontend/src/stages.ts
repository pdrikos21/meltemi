import type { Stage } from "./api";
import { type Words, words } from "./language";

/** What a board says about each stage of a flight. */
export const STAGE_WORDS: Record<Stage, Words> = {
  SCHEDULED: words("Scheduled"),
  CHECK_IN_OPEN: words("Check-in open"),
  BOARDING: words("Boarding"),
  GATE_CLOSED: words("Gate closed"),
  PUSHBACK: words("Leaving the gate"),
  TAXIING: words("Taxiing"),
  TAKEOFF: words("Taking off"),
  CLIMBING: words("Climbing"),
  CRUISING: words("Cruising"),
  DESCENDING: words("Descending"),
  LANDED: words("Landed"),
  ARRIVED: words("Arrived at the gate"),
  COMPLETED: words("Completed"),
};

const WAITING = "bg-foam text-deep";
const IN_THE_AIR = "bg-aegean text-white";
const ON_THE_GROUND_AGAIN = "bg-emerald-50 text-emerald-800";

/** The colours of a stage. The word always stands inside, so nobody has to tell the colours apart. */
export const STAGE_COLOURS: Record<Stage, string> = {
  SCHEDULED: WAITING,
  CHECK_IN_OPEN: WAITING,
  BOARDING: "bg-amber-100 text-amber-900",
  GATE_CLOSED: "bg-red-50 text-red-800",
  PUSHBACK: IN_THE_AIR,
  TAXIING: IN_THE_AIR,
  TAKEOFF: IN_THE_AIR,
  CLIMBING: IN_THE_AIR,
  CRUISING: IN_THE_AIR,
  DESCENDING: IN_THE_AIR,
  LANDED: ON_THE_GROUND_AGAIN,
  ARRIVED: ON_THE_GROUND_AGAIN,
  COMPLETED: "bg-line text-deep",
};
