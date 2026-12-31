import type { SeatStatus } from "../../../api";

/** The fabric of a seat in each state. The legend shows the same colours. */
export const FABRIC: Record<SeatStatus, string> = {
  FREE: "#1b2f63",
  MINE: "#0a50f0",
  HELD: "#f0a63a",
  BOOKED: "#c5ccd8",
};
