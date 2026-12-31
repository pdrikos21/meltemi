import type { Seat } from "../../api";
import { t, type Words } from "../../language";

/** A letter means the same place in every aircraft, so a seat number is enough to know where it is. */
const PLACES: Record<string, Words> = {
  A: "window",
  B: "middle",
  C: "aisle",
  D: "aisle",
  E: "middle",
  F: "window",
  G: "middle",
  H: "aisle",
  J: "aisle",
  K: "window",
};
const LETTERS = Object.keys(PLACES);

export type Layout = {
  /** the letters between two aisles */
  blocks: string[][];
};

export const SINGLE_AISLE: Layout = { blocks: [["A", "B", "C"], ["D", "E", "F"]] };
export const TWIN_AISLE: Layout = { blocks: [["A", "C"], ["D", "E", "G", "H"], ["J", "K"]] };

export type Row = { number: string; seats: Record<string, Seat> };

const letterOf = (seat: string) => seat.slice(-1);
const rowOf = (seat: string) => seat.slice(0, -1);

/** The API sends only seats, and only the large aircraft has a K. */
export const layoutOf = (seats: Seat[]): Layout =>
  seats.some((seat) => letterOf(seat.number) === "K") ? TWIN_AISLE : SINGLE_AISLE;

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

/** What the seats of a row cost on top of the usual price. Only a row behind an emergency exit has more legroom. */
export const legroomOf = (row: Row): number =>
  Math.max(0, ...Object.values(row.seats).map((seat) => seat.extraCents ?? 0));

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

/** The last row has no middle, so a move down continues to the closest seat beside it. */
function nearest(row: Row | undefined, letter: string): string | null {
  if (!row) return null;
  const distance = (other: string) => Math.abs(LETTERS.indexOf(other) - LETTERS.indexOf(letter));
  const [closest] = Object.keys(row.seats).toSorted((a, b) => distance(a) - distance(b));
  return row.seats[closest ?? ""]?.number ?? null;
}
