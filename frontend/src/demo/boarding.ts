import type { BoardingAnswer, BoardingResult, Booking, CheckResult, ExpectedPassenger, TicketCheck } from "../api";
import { cabinOf, crowdOf, strangerOn } from "./cabin";
import { HOUR, instantText, localText, MINUTE } from "./clock";
import { delayAt, type Flight, luck, stageAt, step, zoneOf } from "./flights";
import { Refusal } from "./refusal";
import { type Now, stageOf } from "./sales";
import type { State, Ticket } from "./state";

/** A ticket as its owner sees it. */
export function bookingView(state: State, now: Now, ticket: Ticket): Booking {
  const { flight, passenger, cancelled, cancelledAt, bookedAt, checkedInAt, boardedAt } = ticket;
  const stage = stageOf(state, now, ticket);
  return {
    code: ticket.code,
    tripCode: ticket.tripCode,
    tripSize: ticket.tripSize,
    boardingToken: ticket.boardingToken,
    status: cancelled ? "CANCELLED" : "CONFIRMED",
    flightCode: flight.code,
    origin: flight.origin,
    destination: flight.destination,
    departure: localText(flight.departureAt, zoneOf(flight.origin)),
    arrival: localText(flight.departureAt + flight.durationMinutes * MINUTE, zoneOf(flight.destination)),
    durationMinutes: flight.durationMinutes,
    seat: ticket.seat,
    passenger: passenger.fullName,
    passportEnding: passenger.passport.slice(-3),
    priceCents: ticket.priceCents,
    cardLast4: ticket.cardLast4,
    bookedAt: instantText(bookedAt),
    cancelledAt: cancelledAt === null ? null : instantText(cancelledAt),
    checkedIn: checkedInAt !== null,
    boarded: boardedAt !== null,
    canCheckIn: !cancelled && checkedInAt === null && (stage === "CHECK_IN_OPEN" || stage === "BOARDING"),
    canCancel: !cancelled && boardedAt === null && step(stage) < step("GATE_CLOSED"),
  };
}

/** From one day before the departure until the gate closes. Twice is the same as once. */
export function checkIn(state: State, now: Now, ticket: Ticket): Ticket {
  if (ticket.cancelled) throw new Refusal(409, "ALREADY_CANCELLED");
  if (ticket.checkedInAt !== null) return ticket;
  const stage = stageOf(state, now, ticket);
  if (stage === "SCHEDULED") throw new Refusal(409, "CHECK_IN_NOT_OPEN");
  if (step(stage) >= step("GATE_CLOSED")) throw new Refusal(409, "GATE_CLOSED");
  ticket.checkedInAt = now.world;
  return ticket;
}

/** Maria Papadaki becomes Maria P. */
export function shortName(fullName: string): string {
  const words = fullName.trim().split(/\s+/);
  return words.length === 1 ? (words[0] ?? "") : `${words[0]} ${[...(words.at(-1) ?? "")][0]}.`;
}

function checkResult(state: State, now: Now, ticket: Ticket): CheckResult {
  if (ticket.cancelled) return "CANCELLED";
  if (ticket.boardedAt !== null) return "BOARDED";
  const stage = stageOf(state, now, ticket);
  if (step(stage) >= step("GATE_CLOSED")) return stage === "GATE_CLOSED" ? "GATE_CLOSED" : "DEPARTED";
  return ticket.checkedInAt === null ? "NOT_CHECKED_IN" : "VALID";
}

/** What anybody sees who opens the QR code of a ticket. It only looks. */
export function lookAt(state: State, now: Now, token: string): TicketCheck {
  const ticket = state.tickets.find(({ boardingToken }) => boardingToken === token);
  if (!ticket) throw new Refusal(404, "TICKET_UNKNOWN");
  const { flight, seat, passenger } = ticket;
  return {
    result: checkResult(state, now, ticket),
    flightCode: flight.code,
    origin: flight.origin,
    destination: flight.destination,
    departure: localText(flight.departureAt, zoneOf(flight.origin)),
    seat,
    passenger: shortName(passenger.fullName),
  };
}

/** The passengers of the crowd check in during the day and walk to the gate while it is open. A few never come. */
function stranger(flight: Flight, seat: string, now: Now): ExpectedPassenger {
  const habit = luck(`${flight.code} ${seat} habit`, 1_000) / 1_000;
  const boarding = flight.departureAt + (delayAt(flight, now.world) - 40) * MINUTE;
  const comes = habit < 0.95;
  return {
    seat,
    passenger: strangerOn(flight, seat),
    checkedIn: comes && now.world >= flight.departureAt - 24 * HOUR + habit * 23 * HOUR,
    boarded: comes && now.world >= boarding + habit * 25 * MINUTE,
  };
}

/** Everybody who has a seat, from the front of the cabin to its end. */
export function passengersOf(state: State, now: Now, flight: Flight): ExpectedPassenger[] {
  const tickets = new Map(
    state.tickets.filter((one) => one.flight.code === flight.code && !one.cancelled).map((one) => [one.seat, one]),
  );
  const crowd = crowdOf(flight);
  const seats = state.touched[flight.code]?.seats ?? {};
  return cabinOf(flight).seats.flatMap((seat) => {
    const ticket = tickets.get(seat);
    if (ticket) {
      const { passenger, checkedInAt, boardedAt } = ticket;
      return [{ seat, passenger: passenger.fullName, checkedIn: checkedInAt !== null, boarded: boardedAt !== null }];
    }
    return crowd.has(seat) || seats[seat]?.state === "BOOKED" ? [stranger(flight, seat, now)] : [];
  });
}

/** Lets the passenger of a ticket through the gate of a flight, or says why not. */
export function board(state: State, now: Now, flight: Flight, text: string, scanId: string): BoardingResult {
  const ticket = state.tickets.find(
    ({ boardingToken, code }) => boardingToken === text.trim() || code === text.trim().toUpperCase(),
  );
  if (!ticket) throw new Refusal(404, "TICKET_UNKNOWN");
  const result = boardingAnswer(state, now, flight, ticket, scanId);
  if (result === "BOARDED" && ticket.boardedAt === null) {
    ticket.boardedAt = now.world;
    ticket.scanId = scanId;
  }
  return {
    result,
    flightCode: ticket.flight.code,
    seat: ticket.seat,
    passenger: ticket.passenger.fullName,
    boardedAt: ticket.boardedAt === null ? null : localText(ticket.boardedAt, zoneOf(ticket.flight.origin)),
  };
}

function boardingAnswer(state: State, now: Now, flight: Flight, ticket: Ticket, scanId: string): BoardingAnswer {
  if (ticket.flight.code !== flight.code) return "WRONG_FLIGHT";
  if (ticket.cancelled) return "CANCELLED";
  // The same scan again gets the same answer
  if (ticket.boardedAt !== null) return ticket.scanId === scanId ? "BOARDED" : "ALREADY_BOARDED";
  if (ticket.checkedInAt === null) return "NOT_CHECKED_IN";
  const stage = stageAt(state.touched[flight.code]?.flight ?? flight, now.world);
  if (step(stage) < step("BOARDING")) return "BOARDING_NOT_OPEN";
  return stage === "BOARDING" ? "BOARDED" : "GATE_CLOSED";
}
