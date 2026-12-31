import { STAGES, type FlightCourse, type FlightStatus, type Stage } from "../api";
import { addDays, dayOf, localTime } from "../format";
import { AIRPORTS, HUB, NETWORK } from "./cities";
import { DAY, HOUR, instantText, localText, MINUTE, momentOf } from "./clock";

/**
 * A flight of the demo.
 * @property crowd how many of a hundred seats the invented passengers have, so that a cabin is not empty
 * @property gate set when an administrator moved the flight
 * @property delayMinutes set when an administrator decided the delay
 */
export type Flight = {
  code: string;
  origin: string;
  destination: string;
  departureAt: number;
  durationMinutes: number;
  priceCents: number;
  crowd: number;
  gate: string | null;
  delayMinutes: number | null;
  archived: boolean;
};

const places = new Map(AIRPORTS.map((airport, index) => [airport.code, { airport, index }]));

export function placeOf(code: string) {
  const place = places.get(code);
  if (!place) throw new Error(`Meltemi does not fly to ${code}`);
  return place;
}

export const isAirport = (code: unknown): code is string => typeof code === "string" && places.has(code);
export const zoneOf = (code: string) => placeOf(code).airport.timeZone;

// ---------- Numbers that look random and are always the same ----------

/** hashCode() of a Java string. */
function hashOf(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0;
  return hash;
}

/** Spreads the bits, because the codes of two days differ in one digit only. The same steps as in Punctuality.java. */
function mix(value: number): number {
  let mixed = value ^ (value >>> 16);
  mixed = Math.imul(mixed, 0x85ebca6b);
  mixed ^= mixed >>> 13;
  mixed = Math.imul(mixed, 0xc2b2ae35);
  return mixed ^ (mixed >>> 16);
}

const remainder = (value: number, by: number) => ((value % by) + by) % by;

/** A number from 0 up to the limit. The same text always gets the same one. */
export const luck = (text: string, limit: number) => remainder(mix(hashOf(text)), limit);

/** About one flight in six is late, by 10 to 75 minutes, and it is the same one as in the real Meltemi. */
export function usualDelay(code: string): number {
  const mixed = mix(hashOf(code));
  return remainder(mixed, 6) === 0 ? 10 + 5 * ((mixed >>> 8) % 14) : 0;
}

/** The gate of a flight that no administrator has moved, as in Gates.java. */
export function usualGate(origin: string, destination: string): string {
  const to = placeOf(destination);
  if (origin !== HUB) return String(1 + ((placeOf(origin).index * 7 + to.index) % 12));
  const isNear = (area: string) => area === "GREECE" || area === "EUROPE";
  const near = isNear(to.airport.area);
  const citiesBefore = AIRPORTS.slice(0, to.index).filter(
    ({ code, area }) => code !== origin && isNear(area) === near,
  ).length;
  return (near ? "B" : "A") + (citiesBefore + 1);
}

// ---------- The timetable ----------

const DAYS_BEFORE = 2;
const DAYS_AFTER = 14;
const BACK_DISCOUNT_CENTS = 400;

export const codeOf = (origin: string, destination: string, departure: string) =>
  placeOf(origin).airport.city.charAt(0) +
  placeOf(destination).airport.city.charAt(0) +
  departure.slice(2, 13).replace(/[-T]/g, "");

/** People pay more around the weekend. Always whole euros. */
function priceOn(day: string, usual: number): number {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  const percent = [120, 100, 90, 90, 100, 120, 100][weekday] ?? 100;
  return Math.round((usual * percent) / 10_000) * 100;
}

function sample(origin: string, destination: string, day: string, time: string, minutes: number, usual: number): Flight {
  const departure = `${day}T${time}`;
  const code = codeOf(origin, destination, departure);
  return {
    code,
    origin,
    destination,
    departureAt: momentOf(departure, zoneOf(origin)),
    durationMinutes: minutes,
    priceCents: priceOn(day, usual),
    // One flight in five is still empty, so an administrator has something to change
    crowd: luck(`${code} empty`, 5) === 0 ? 0 : 15 + luck(`${code} crowd`, 61),
    gate: null,
    delayMinutes: null,
    archived: false,
  };
}

let made: { today: string; flights: Flight[] } | undefined;

/**
 * The flights around a day of the airline. They follow from the date alone, so nobody has to save them.
 * The last two days belong to it, because the longest flights of them are still in the air.
 */
export function sampleFlights(now: number): Flight[] {
  const today = dayOf(localTime(now, zoneOf(HUB)));
  if (made?.today !== today) {
    const flights = Array.from({ length: DAYS_BEFORE + 1 + DAYS_AFTER }, (_, i) => addDays(today, i - DAYS_BEFORE)).flatMap(
      (day) =>
        NETWORK.flatMap(({ city, out, back, durationMinutes, priceCents }) => [
          sample(HUB, city, day, out, durationMinutes, priceCents),
          sample(city, HUB, day, back, durationMinutes, priceCents - BACK_DISCOUNT_CENTS),
        ]),
    );
    made = { today, flights };
  }
  return made.flights;
}

// ---------- What a flight is doing, as in FlightPlan.java ----------

const share = (limit: number, part: number) => Math.min(limit, part);

export function delayAt({ code, departureAt, delayMinutes }: Flight, now: number): number {
  if (delayMinutes !== null) return delayMinutes;
  return now < departureAt - 3 * HOUR ? 0 : usualDelay(code);
}

/** When each stage after the first one begins, in the order of the stages. */
function startsOf(flight: Flight, now: number): number[] {
  const whole = flight.durationMinutes * MINUTE;
  const out = flight.departureAt + delayAt(flight, now) * MINUTE;
  const arrival = out + whole;
  const takeoff = out + share(10 * MINUTE, whole / 5);
  const landing = arrival - share(5 * MINUTE, whole / 10);
  const air = landing - takeoff;
  return [
    flight.departureAt - DAY,
    out - 40 * MINUTE,
    out - 15 * MINUTE,
    out,
    out + share(4 * MINUTE, whole / 12),
    takeoff,
    takeoff + share(MINUTE, air / 20),
    takeoff + share(20 * MINUTE, air / 3),
    landing - share(25 * MINUTE, air / 3),
    landing,
    arrival,
    arrival + 30 * MINUTE,
  ];
}

/** The place of a stage in the order that every flight goes through. */
export const step = (stage: Stage) => STAGES.indexOf(stage);

export const stageAt = (flight: Flight, now: number): Stage =>
  STAGES[startsOf(flight, now).filter((start) => start <= now).length] ?? "COMPLETED";

export function statusOf(flight: Flight, now: number): FlightStatus {
  const { code, origin, destination, departureAt, durationMinutes } = flight;
  const delayMinutes = delayAt(flight, now);
  const out = departureAt + delayMinutes * MINUTE;
  const [from, to] = [zoneOf(origin), zoneOf(destination)];
  return {
    code,
    origin,
    destination,
    stage: stageAt(flight, now),
    departure: localText(departureAt, from),
    expectedDeparture: localText(out, from),
    arrival: localText(departureAt + durationMinutes * MINUTE, to),
    expectedArrival: localText(out + durationMinutes * MINUTE, to),
    delayMinutes,
    gate: now < out - 2 * HOUR ? null : (flight.gate ?? usualGate(origin, destination)),
  };
}

export function courseOf(flight: Flight, now: number): FlightCourse {
  const starts = Object.fromEntries(startsOf(flight, now).map((start, i) => [STAGES[i + 1], instantText(start)]));
  return { flight: statusOf(flight, now), starts: starts as FlightCourse["starts"] };
}

export const isInTheAir = (flight: Flight, now: number) => {
  const stage = step(stageAt(flight, now));
  return stage >= step("TAKEOFF") && stage < step("LANDED");
};

/** What a board of an airport shows: the next half day, and for a while also what has just left or arrived. */
export function boardOf(flights: Flight[], airport: string, direction: string, now: number): FlightStatus[] {
  const leaving = direction === "departures";
  const planned = (flight: Flight) => flight.departureAt + (leaving ? 0 : flight.durationMinutes * MINUTE);
  return flights
    .filter((flight) => (leaving ? flight.origin : flight.destination) === airport)
    .filter((flight) => {
      const expected = planned(flight) + delayAt(flight, now) * MINUTE;
      return expected > now - 30 * MINUTE && (leaving ? planned(flight) : expected) < now + 12 * HOUR;
    })
    .toSorted((one, other) => planned(one) - planned(other) || one.code.localeCompare(other.code))
    .map((flight) => statusOf(flight, now));
}
