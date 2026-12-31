import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiFailure } from "./api";
import type { Words } from "./language";

const MESSAGES: Record<string, Words> = {
  INVALID_CREDENTIALS: "The email, username or password is not correct.",
  EMAIL_TAKEN: "An account with this email already exists.",
  USERNAME_TAKEN: "This username is taken.",
  PASSPORT_TAKEN: "An account with this passport already exists.",
  WRONG_PASSWORD: "This is not your current password.",
  SAME_PASSWORD: "Choose a password that is different from the current one.",
  PASSWORD_ALREADY_CHANGED: "The password was just changed from another device. Sign in again.",
  VALIDATION_FAILED: "Check this field.",
  REACTIVATION_FAILED: "The passport or the code is not correct.",
  TOO_MANY_ATTEMPTS: "Too many attempts. Wait 15 minutes, then try again.",
  NOT_SIGNED_IN: "Your session has ended. Sign in again.",
  FLIGHT_CODE_TAKEN: "Another flight already has the code of this hour. Choose another hour.",
  FLIGHT_NOT_FOUND: "This flight is not in the timetable any more.",
  SEATS_TAKEN: "A passenger just took a seat, so this flight cannot change.",
  SEAT_UNAVAILABLE: "Another passenger just took this seat. Choose another one.",
  TOO_MANY_HOLDS: "You can hold up to four seats on a flight. Release one first.",
  HOLD_ENDED: "The time for a seat has ended, so nothing was charged.",
  TEST_CARD_REQUIRED: "Use one of the test cards.",
  CARD_DECLINED: "The bank declined this card. Use another one.",
  INSUFFICIENT_FUNDS: "This card does not have enough money. Use another one.",
  PAYMENT_NOT_VALID: "This payment could not be used. Try again.",
  ALREADY_BOOKED: "You have already booked this seat.",
  BOOKING_NOT_FOUND: "Your account has no booking with this code.",
  TICKET_UNKNOWN: "This is not a ticket of Meltemi.",
  ALREADY_CANCELLED: "This booking is already cancelled.",
  FLIGHT_DEPARTED: "This flight has departed, so the booking cannot be cancelled.",
  SIMULATION_RUNNING: "Somebody else has just started a simulation. You can watch it here.",
  SIMULATION_OFF: "The simulation is switched off on this server.",
  GATE_CLOSED: "The gate has closed, so this is not possible any more.",
  ALREADY_BOARDED: "This ticket has passed the gate, so it cannot be cancelled.",
  CHECK_IN_NOT_OPEN: "The check-in opens one day before the departure.",
  BUSY: "Many people are booking this flight right now. Try again in a moment.",
  UNREACHABLE: "Meltemi did not answer. Check your connection and try again.",
};

/** The message for a problem that has no field, for example of a button. The caller translates it. */
export function failureMessage(error: unknown): Words {
  const code = error instanceof ApiFailure ? error.code : "";
  return MESSAGES[code] ?? "Something went wrong. Try again in a moment.";
}

/** Shows the error next to its field, or above the button when it is not about one. */
export function showFailure<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>, fields: Path<T>[]) {
  const message = failureMessage(error);
  const wrong = error instanceof ApiFailure ? fields.filter((field) => error.fields.includes(field)) : [];
  if (wrong.length === 0) {
    setError("root", { message });
  }
  wrong.forEach((field, i) => setError(field, { message }, { shouldFocus: i === 0 }));
}
