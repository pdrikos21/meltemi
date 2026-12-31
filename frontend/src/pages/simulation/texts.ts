import { Banknote, CircleOff, type LucideIcon, Rocket, Ticket, Users } from "lucide-react";
import type { Scenario, SimulationCount, SimulationEvent, SimulationRule } from "../../api";
import { t, type Words } from "../../language";

export const SCENARIOS: Record<Scenario, { title: Words; text: Words; icon: LucideIcon }> = {
  ONE_SEAT: {
    title: "Two travellers, one seat",
    text: "Both press the last seat at the same moment. Who gets it, and what does the other one hear?",
    icon: Users,
  },
  THOUSAND_BOOKINGS: {
    title: "A thousand bookings at once",
    text: "1,000 travellers book on five flights with enough seats. Does anybody get the seat of somebody else?",
    icon: Rocket,
  },
  SOLD_OUT: {
    title: "A thousand people, one flight",
    text: "1,000 travellers want 220 seats. The flight must be full, and nobody may pay without a ticket.",
    icon: Ticket,
  },
  PAYMENT_OUTAGE: {
    title: "The bank goes away",
    text: "The bank does not answer for five seconds, sometimes after it has kept the money aside. Does anybody pay twice?",
    icon: Banknote,
  },
  AIRPORT_CLOSED: {
    title: "The airport closes",
    text: "300 travellers cancel at once, and each of them presses twice. Everybody must get the money back once.",
    icon: CircleOff,
  },
};

export const RULES: Record<SimulationRule, Words> = {
  NO_SEAT_TWICE: "No seat was sold twice",
  SEATS_MATCH_TICKETS: "Every sold seat has its ticket",
  EVERYBODY_ANSWERED: "Everybody got a clear answer",
  NOBODY_PAID_TWICE: "Nobody paid twice",
  MONEY_MATCHES: "The money matches the tickets to the cent",
  SAME_ANSWER_TWICE: "Whoever asked twice got the same ticket",
};

/** In the order of the screen. The refunded money has a text of its own. */
export const COUNTS: Record<Exclude<SimulationCount, "REFUNDED_CENTS">, Words> = {
  TICKETS: "Tickets sold",
  SEAT_WAS_TAKEN: "Somebody else was faster",
  TOLD_SOLD_OUT: "Heard that the flight is full",
  ASKED_AGAIN: "Requests that were sent again",
  UNHEARD_PAYMENTS: "Payments that nobody heard about, never charged",
  CONFIRMED_TWICE: "Confirmed twice on purpose",
  CANCELLED: "Tickets cancelled",
  ALREADY_CANCELLED: "Second presses, without a second refund",
};

export function textOf({ what, who, detail, tookMs }: SimulationEvent): string {
  const words = { who: who ?? "", detail: detail ?? "", ms: tookMs ?? 0 };
  switch (what) {
    case "ONE_SEAT_LEFT":
      return t("Only seat {{detail}} is left.", words);
    case "PRESSED_TOGETHER":
      return t("Maria and Nikos press seat {{detail}} at the same moment.", words);
    case "GOT_THE_SEAT":
      return t("{{who}} gets the seat, after {{ms}} ms.", words);
    case "SEAT_TAKEN":
      return t("{{who}} hears that somebody else has it, after {{ms}} ms.", words);
    case "BOUGHT":
      return t("{{who}} pays and gets the ticket {{detail}}.", words);
    case "SAME_TICKET":
      return t("{{who}} sends the same request again and gets the same ticket {{detail}}.", words);
    case "SOLD_OUT":
      return t("{{who}} looks again: the flight is full.", words);
    case "CANCELLED":
      return t("{{who}} cancels, and seat {{detail}} is free again.", words);
    case "EVERYBODY_STARTS":
      return t("Everybody starts at the same moment.");
    case "PAYMENTS_DOWN":
      return t("The bank stops answering, and everybody wants to pay.");
    case "PAYMENTS_BACK":
      return t("The bank is back.");
    case "AIRPORT_CLOSES":
      return t("The airport closes, and everybody cancels.");
    case "EVERYBODY_ANSWERED":
      return t("Everybody has an answer.");
  }
}
