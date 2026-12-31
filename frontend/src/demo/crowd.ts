import { cabinOf } from "./cabin";
import { countSeats, findFlight, isOnSale, type Now, takenBy, touch } from "./sales";
import type { State } from "./state";

/** The holder of the seats that invented passengers look at. */
const CROWD = "crowd";
const LOOKING = 60_000;
/** They leave enough seats for the visitor. */
const FULL = 0.85;

/**
 * Somebody else does something on a flight that the visitor looks at: holds a seat, buys it or lets it go.
 * So the seats change colour without a reload, as they do in the real Meltemi when many people book together.
 *
 * @param luck a number from 0 to 1
 * @returns whether anything changed
 */
export function crowdMoves(state: State, now: Now, code: string, luck = Math.random()): boolean {
  const flight = findFlight(state, now, code);
  if (!flight || !isOnSale(flight, now)) return false;
  const seats = touch(state, flight).seats;
  const looked = Object.entries(seats).find(
    ([, { state: kind, holder, expiresAt = 0 }]) =>
      // For some seconds everybody can see that somebody holds it
      kind === "HELD" && holder === CROWD && expiresAt - LOOKING < now.real - 9_000,
  );
  if (looked) {
    const [seat, { holdId }] = looked;
    if (luck < 0.6) seats[seat] = { state: "BOOKED", holdId, holder: CROWD };
    else delete seats[seat];
    return true;
  }
  const { free } = countSeats(state, flight, now);
  const all = cabinOf(flight).seats;
  if (1 - free / all.length > FULL) return false;
  const choice = all.filter((seat) => !takenBy(state, flight, seat, now));
  const seat = choice[Math.floor(luck * choice.length)];
  if (!seat) return false;
  seats[seat] = { state: "HELD", holdId: `h_${crypto.randomUUID()}`, holder: CROWD, expiresAt: now.real + LOOKING };
  return true;
}
