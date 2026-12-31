import type { Seat } from "../../../api";
import { layoutOf, legroomOf, toRows } from "../seatPlan";

/** All sizes are in metres. The nose is far away (-z), so row 1 is at the top like on the flat map. */
const SEAT_WIDTH = 0.52;
const AISLE_WIDTH = { one: 0.62, two: 0.56 };
const ROW_DEPTH = 0.84;
/** Extra room in front of a row beside an emergency exit */
const EXIT_ROOM = 0.42;
/** From the outer seats to the wall */
const WALL_GAP = 0.1;

export type Place = { seat: string; row: string; x: number; z: number };
export type CabinPlan = {
  places: Place[];
  rows: { number: string; z: number }[];
  /** the middle of each aisle */
  aisles: number[];
  aisleWidth: number;
  /** where an emergency exit is, on both sides */
  exits: number[];
  /** from the middle of the cabin to its wall */
  halfWidth: number;
  /** the middle of the last row. The first one is at 0 */
  end: number;
};

/** Gives every seat its place in the cabin. */
export function planCabin(seats: Seat[]): CabinPlan {
  const rows = toRows(seats);
  const layout = layoutOf(seats);
  const aisleWidth = layout.blocks.length > 2 ? AISLE_WIDTH.two : AISLE_WIDTH.one;
  const letters = new Map<string, number>();
  const aisles: number[] = [];
  let x = 0;
  layout.blocks.forEach((block, index) => {
    if (index > 0) {
      aisles.push(x + aisleWidth / 2);
      x += aisleWidth;
    }
    for (const letter of block) {
      letters.set(letter, x + SEAT_WIDTH / 2);
      x += SEAT_WIDTH;
    }
  });
  const middle = x / 2;

  let z = -ROW_DEPTH;
  const exits: number[] = [];
  const places: Place[] = [];
  const placedRows = rows.map((row) => {
    const { number, seats } = row;
    z += ROW_DEPTH;
    if (legroomOf(row) > 0) {
      z += EXIT_ROOM;
      exits.push(z - (ROW_DEPTH + EXIT_ROOM) / 2);
    }
    for (const [letter, seat] of Object.entries(seats)) {
      places.push({ seat: seat.number, row: number, x: letters.get(letter)! - middle, z });
    }
    return { number, z };
  });

  return {
    places,
    rows: placedRows,
    aisles: aisles.map((aisle) => aisle - middle),
    aisleWidth,
    exits,
    halfWidth: middle + WALL_GAP,
    end: z,
  };
}
