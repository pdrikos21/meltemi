import { MINUTE } from "./clock";
import { cabinOf, crowdOf, extraCents } from "./cabin";
import { type Flight, sampleFlights, stageAt, step } from "./flights";
import { Refusal } from "./refusal";
import type { State, TakenSeat, Ticket } from "./state";

/** Real time for holds and payments, and the time of the airline for flights. */
export type Now = { real: number; world: number };

const SALE_ENDS = 45 * MINUTE;
const HOLD_TIME = 10 * MINUTE;
const MAX_HOLDS = 4;

const CARDS: Record<string, string | null> = {
  "4242424242424242": null,
  "4000000000000002": "CARD_DECLINED",
  "4000000000009995": "INSUFFICIENT_FUNDS",
};

// ---------- Flights and their seats ----------

/** Every flight that exists around this moment, with what people changed on it. */
export function allFlights(state: State, now: Now): Flight[] {
  const flights = new Map(sampleFlights(now.world).map((flight) => [flight.code, flight]));
  for (const { flight } of Object.values(state.touched)) flights.set(flight.code, flight);
  return [...flights.values()].filter((flight) => !flight.archived);
}

export function findFlight(state: State, now: Now, code: string): Flight | undefined {
  const flight = state.touched[code]?.flight ?? sampleFlights(now.world).find((one) => one.code === code);
  return flight?.archived ? undefined : flight;
}

/** The place where changes of a flight are kept. Until the first change, the date alone says everything about it. */
export function touch(state: State, flight: Flight) {
  return (state.touched[flight.code] ??= { flight: { ...flight }, seats: {} });
}

export const isOnSale = (flight: Flight, now: Now) => flight.departureAt > now.world + SALE_ENDS;

/** Who has a seat, or undefined when it is free. A hold that has ended counts as a free seat at once. */
export function takenBy(state: State, flight: Flight, seat: string, now: Now): TakenSeat | undefined {
  const taken = state.touched[flight.code]?.seats[seat];
  if (taken && (taken.state === "BOOKED" || (taken.expiresAt ?? 0) > now.real)) return taken;
  return crowdOf(flight).has(seat) ? { state: "BOOKED", holdId: "", holder: "" } : undefined;
}

export function countSeats(state: State, flight: Flight, now: Now) {
  const { seats, legroom, legroomCents } = cabinOf(flight);
  const crowd = crowdOf(flight);
  const others = Object.entries(state.touched[flight.code]?.seats ?? {}).filter(([seat]) =>
    takenBy(state, flight, seat, now),
  );
  const booked = [...crowd, ...others.filter(([, taken]) => taken.state === "BOOKED").map(([seat]) => seat)];
  const free = seats.length - crowd.size - others.length;
  // Most flights have hundreds of usual seats left, so the first free one ends the search
  const usualLeft = seats.some((seat) => !legroom.has(seat) && !takenBy(state, flight, seat, now));
  return {
    free,
    booked: booked.length,
    held: seats.length - free - booked.length,
    soldCents:
      booked.length * flight.priceCents + booked.filter((seat) => legroom.has(seat)).length * legroomCents,
    lowestPriceCents: flight.priceCents + (free > 0 && !usualLeft ? legroomCents : 0),
  };
}

// ---------- Hold ----------

/** Takes a seat for ten minutes. The same key always gets the same hold, and never ten more minutes. */
export function holdSeat(state: State, now: Now, userId: string, key: string, code: string, seat: string) {
  const requestId = `${userId}|hold|${key}`;
  const earlier = state.holds[state.requests[requestId] ?? ""];
  if (earlier) {
    if (earlier.flight !== code || earlier.seat !== seat) throw new Refusal(409, "IDEMPOTENCY_KEY_REUSED");
    return earlier;
  }
  const flight = findFlight(state, now, code);
  if (!flight || !isOnSale(flight, now)) throw new Refusal(404, "FLIGHT_NOT_FOUND");
  if (!cabinOf(flight).seats.includes(seat)) throw new Refusal(400, "VALIDATION_FAILED", "seat");
  if (takenBy(state, flight, seat, now)) throw new Refusal(409, "SEAT_UNAVAILABLE", "seat");
  if (holdsOn(state, flight, userId, now).length >= MAX_HOLDS) throw new Refusal(409, "TOO_MANY_HOLDS");

  const hold = { holdId: `h_${crypto.randomUUID()}`, userId, flight: code, seat, expiresAt: now.real + HOLD_TIME };
  const { holdId, expiresAt } = hold;
  touch(state, flight).seats[seat] = { state: "HELD", holdId, holder: userId, expiresAt };
  state.holds[holdId] = hold;
  state.requests[requestId] = holdId;
  return hold;
}

/** The seats that a person holds on a flight and has not paid yet. */
export const holdsOn = (state: State, flight: Flight, userId: string, now: Now) =>
  Object.entries(state.touched[flight.code]?.seats ?? {})
    .filter(([, { state: kind, holder, expiresAt = 0 }]) => kind === "HELD" && holder === userId && expiresAt > now.real)
    .map(([seat, { holdId, expiresAt = 0 }]) => ({
      holdId,
      seat,
      expiresAt,
      priceCents: flight.priceCents + extraCents(flight, seat),
    }));

/** Gives a seat back, but only while this hold still has it. A late request cannot touch the next passenger. */
export function release(state: State, userId: string, holdId: string) {
  const hold = state.holds[holdId];
  const seats = hold?.userId === userId ? state.touched[hold.flight]?.seats : undefined;
  if (hold && seats?.[hold.seat]?.holdId === holdId && seats[hold.seat]?.state === "HELD") delete seats[hold.seat];
}

/** The holds with these ids together with their flights, or nothing when one of them has ended. */
function heldSeats(state: State, now: Now, userId: string, holdIds: string[]) {
  const held = holdIds.flatMap((holdId) => {
    const hold = state.holds[holdId];
    const flight = hold?.userId === userId ? findFlight(state, now, hold.flight) : undefined;
    const taken = hold && flight && takenBy(state, flight, hold.seat, now);
    return hold && flight && taken?.holdId === holdId && taken.state === "HELD" && isOnSale(flight, now)
      ? [{ ...hold, flight, priceCents: flight.priceCents + extraCents(flight, hold.seat) }]
      : [];
  });
  return held.length > 0 && held.length === holdIds.length && new Set(holdIds).size === holdIds.length ? held : null;
}

// ---------- Pay, confirm and cancel ----------

/** Plays the bank. The amount comes from the flights and never from the form, and only four digits of the card stay. */
export function pay(state: State, now: Now, userId: string, holdIds: string[], cardNumber: string) {
  const card = cardNumber.replaceAll(" ", "");
  const refusal = CARDS[card];
  if (refusal === undefined) throw new Refusal(400, "TEST_CARD_REQUIRED", "cardNumber");
  const held = heldSeats(state, now, userId, holdIds);
  if (!held) throw new Refusal(409, "HOLD_ENDED");
  if (refusal) throw new Refusal(402, refusal, "cardNumber");
  const payment = {
    id: `test_${crypto.randomUUID()}`,
    userId,
    holdIds,
    amountCents: held.reduce((sum, { priceCents }) => sum + priceCents, 0),
    refundedCents: 0,
    cardLast4: card.slice(-4),
    status: "AUTHORIZED" as const,
  };
  state.payments.push(payment);
  return payment;
}

// No I, L, O, 0 and 1, because people confuse them
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const randomText = (letters: string, length: number) =>
  Array.from(crypto.getRandomValues(new Uint32Array(length)), (number) => letters[number % letters.length]).join("");
const boardingToken = () => crypto.randomUUID().replaceAll("-", "").slice(0, 22);
/** For temporary passwords and for the code that opens an account again. It always has a digit. */
export const secretCode = () => `${randomText("abcdefghjkmnpqrstuvwxyz23456789", 11)}${randomText("23456789", 1)}`;

export type TicketWish = { holdId: string; passenger: { fullName: string; passport: string } };

const tripOf = (state: State, tripCode: string) =>
  state.tickets
    .filter((ticket) => ticket.tripCode === tripCode)
    .toSorted((one, other) => one.flight.departureAt - other.flight.departureAt);

/** Sells every seat of the request, or none of them. A repeated request gets the same tickets. */
export function confirm(
  state: State,
  now: Now,
  userId: string,
  key: string,
  paymentId: string,
  wishes: TicketWish[],
): Ticket[] {
  const requestId = `${userId}|confirm|${key}`;
  const earlier = state.requests[requestId];
  if (earlier) return tripOf(state, earlier);

  const holdIds = wishes.map(({ holdId }) => holdId);
  const held = heldSeats(state, now, userId, holdIds);
  if (!held) {
    const sold = state.tickets.some((ticket) => ticket.userId === userId && holdIds.includes(ticket.holdId));
    throw new Refusal(409, sold ? "ALREADY_BOOKED" : "HOLD_ENDED");
  }
  const payment = state.payments.find(({ id, userId: payer }) => id === paymentId && payer === userId);
  const forTheseSeats = payment?.holdIds.toSorted().join() === holdIds.toSorted().join();
  if (!payment || payment.status !== "AUTHORIZED" || !forTheseSeats) throw new Refusal(409, "PAYMENT_NOT_VALID");

  payment.status = "CAPTURED";
  const codes = held.map(() => randomText(LETTERS, 6));
  const tripCode = codes[0] ?? "";
  held.forEach(({ holdId, flight, seat, priceCents }, i) => {
    touch(state, flight).seats[seat] = { state: "BOOKED", holdId, holder: userId };
    const passenger = wishes[i]?.passenger ?? { fullName: "", passport: "" };
    const ticket: Ticket = {
      code: codes[i] ?? "",
      tripCode,
      tripSize: held.length,
      boardingToken: boardingToken(),
      userId,
      holdId,
      flight: { ...flight },
      seat,
      passenger: { fullName: passenger.fullName.trim(), passport: passenger.passport.trim().toUpperCase() },
      priceCents,
      paymentId,
      cardLast4: payment.cardLast4,
      cancelled: false,
      bookedAt: now.real,
      cancelledAt: null,
      checkedInAt: null,
      boardedAt: null,
      scanId: null,
    };
    state.tickets.push(ticket);
    tell(state, now, ticket, "BOOKING_CONFIRMED");
  });
  state.requests[requestId] = tripCode;
  return tripOf(state, tripCode);
}

/** What the flight of a ticket is doing now. Without the flight, nothing is possible any more. */
export function stageOf(state: State, now: Now, ticket: Ticket) {
  const flight = findFlight(state, now, ticket.flight.code) ?? ticket.flight;
  return stageAt(flight, now.world);
}

/** Frees the seat and gives the money back, once, however many requests arrive. */
export function cancel(state: State, now: Now, userId: string, key: string, ticket: Ticket): Ticket {
  const requestId = `${userId}|cancel|${key}`;
  if (state.requests[requestId] === ticket.code) return ticket;
  if (ticket.cancelled) throw new Refusal(409, "ALREADY_CANCELLED");
  if (ticket.boardedAt !== null) throw new Refusal(409, "ALREADY_BOARDED");
  const stage = stageOf(state, now, ticket);
  if (step(stage) >= step("GATE_CLOSED")) {
    throw new Refusal(409, stage === "GATE_CLOSED" ? "GATE_CLOSED" : "FLIGHT_DEPARTED");
  }
  const seats = state.touched[ticket.flight.code]?.seats;
  if (seats?.[ticket.seat]?.holdId === ticket.holdId) delete seats[ticket.seat];
  const payment = state.payments.find(({ id }) => id === ticket.paymentId);
  if (!payment) throw new Error(`Payment ${ticket.paymentId} cannot be refunded`);
  payment.refundedCents += ticket.priceCents;
  if (payment.refundedCents === payment.amountCents) payment.status = "REFUNDED";
  ticket.cancelled = true;
  ticket.cancelledAt = now.real;
  state.requests[requestId] = ticket.code;
  tell(state, now, ticket, "BOOKING_CANCELLED");
  return ticket;
}

function tell(state: State, now: Now, ticket: Ticket, type: "BOOKING_CONFIRMED" | "BOOKING_CANCELLED") {
  state.news.unshift({
    id: crypto.randomUUID(),
    userId: ticket.userId,
    type,
    bookingCode: ticket.code,
    destination: ticket.flight.destination,
    seat: ticket.seat,
    priceCents: ticket.priceCents,
    createdAt: new Date(now.real).toISOString(),
    read: false,
  });
}
