import type { Seat } from "../../api";
import { t, type Words } from "../../language";

export const LETTERS = ["A", "B", "C", "D", "E", "F"];
export const LEFT_SIDE = LETTERS.slice(0, 3);
export const RIGHT_SIDE = LETTERS.slice(3);

const PLACES: Record<string, Words> = {
  A: "window",
  B: "middle",
  C: "aisle",
  D: "aisle",
  E: "middle",
  F: "window",
};

export type Row = { number: string; seats: Record<string, Seat> };

const letterOf = (seat: string) => seat.slice(-1);
const rowOf = (seat: string) => seat.slice(0, -1);

export function placeOf(seat: string): string {
  const place = PLACES[letterOf(seat)];
  return place ? t(place) : "";
}

/** Groups the seats of the API into rows, from the front to the back. */
export function toRows(seats: Seat[]): Row[] {
  const rows = new Map<string, Row>();
  for (const seat of seats) {
    const number = rowOf(seat.number);
    const row = rows.get(number) ?? { number, seats: {} };
    row.seats[letterOf(seat.number)] = seat;
    rows.set(number, row);
  }
  return [...rows.values()];
}

/** The seat that a key of the keyboard leads to, or null when the key does nothing. */
export function seatAfterKey(rows: Row[], from: string, key: string): string | null {
  const index = rows.findIndex((row) => row.number === rowOf(from));
  const row = rows[index];
  if (!row) return null;
  const letters = LETTERS.filter((letter) => row.seats[letter]);
  const position = letters.indexOf(letterOf(from));

  switch (key) {
    case "ArrowLeft":
      return row.seats[letters[position - 1] ?? ""]?.number ?? null;
    case "ArrowRight":
      return row.seats[letters[position + 1] ?? ""]?.number ?? null;
    case "Home":
      return row.seats[letters[0] ?? ""]?.number ?? null;
    case "End":
      return row.seats[letters.at(-1) ?? ""]?.number ?? null;
    case "ArrowUp":
      return nearest(rows[index - 1], letterOf(from));
    case "ArrowDown":
      return nearest(rows[index + 1], letterOf(from));
    default:
      return null;
  }
}

/** The last row has no C and D, so a move down from them continues to the seat beside. */
function nearest(row: Row | undefined, letter: string): string | null {
  if (!row) return null;
  const distance = (other: string) => Math.abs(LETTERS.indexOf(other) - LETTERS.indexOf(letter));
  const [closest] = Object.keys(row.seats).toSorted((a, b) => distance(a) - distance(b));
  return row.seats[closest ?? ""]?.number ?? null;
}
