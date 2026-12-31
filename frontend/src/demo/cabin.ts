import { type Flight, luck } from "./flights";

/** The two cabins of Aircraft.java. In both of them the last row is shorter. */
type Cabin = { seats: string[]; legroom: Set<string>; legroomCents: number };

function cabin(fullRows: number, fullRow: string, lastRow: string, legroomRows: number[], legroomCents: number): Cabin {
  const row = (number: number, letters: string) => [...letters].map((letter) => number + letter);
  return {
    seats: [
      ...Array.from({ length: fullRows }, (_, i) => row(i + 1, fullRow)).flat(),
      ...row(fullRows + 1, lastRow),
    ],
    legroom: new Set(legroomRows.flatMap((number) => row(number, fullRow))),
    legroomCents,
  };
}

const SINGLE_AISLE = cabin(36, "ABCDEF", "ABEF", [14, 26], 1_800);
const TWIN_AISLE = cabin(37, "ACDEGHJK", "ACJK", [13, 27], 4_500);

export const cabinOf = (flight: Flight) => (flight.durationMinutes <= 360 ? SINGLE_AISLE : TWIN_AISLE);

/** What a seat with more legroom costs on top of the usual price. */
export const extraCents = (flight: Flight, seat: string) =>
  cabinOf(flight).legroom.has(seat) ? cabinOf(flight).legroomCents : 0;

const sold = new Map<string, Set<string>>();

/** The seats of the invented passengers. They follow from the code of the flight, so nobody has to save them. */
export function crowdOf(flight: Flight): Set<string> {
  if (flight.crowd === 0) return new Set();
  const key = `${flight.code} ${flight.crowd}`;
  let seats = sold.get(key);
  if (!seats) {
    seats = new Set(cabinOf(flight).seats.filter((seat) => luck(`${flight.code} ${seat}`, 100) < flight.crowd));
    sold.set(key, seats);
  }
  return seats;
}

const FIRST = "Maria Giorgos Eleni Nikos Anna Dimitris Sofia Kostas Katerina Yannis Emma Luca Chloe Omar Ingrid Hugo Yuki Ana Noah Priya";
const LAST =
  "Papadopoulos Nikolaou Georgiou Makris Alexiou Lambrou Vlachos Ioannou Rossi Muller Dubois Silva Hansen Novak Tanaka Khan Smith Garcia Kowalski Haddad";
const pick = (names: string, text: string) => {
  const all = names.split(" ");
  return all[luck(text, all.length)] ?? "";
};

/** Who sits on a seat of the crowd. */
export const strangerOn = (flight: Flight, seat: string) =>
  `${pick(FIRST, `${flight.code} ${seat} first`)} ${pick(LAST, `${flight.code} ${seat} last`)}`;
