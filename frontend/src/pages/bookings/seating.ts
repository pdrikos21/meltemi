import type { HeldFlight } from "../../api";

/** For each flight, the hold of every passenger. It is null when the passenger is not on that flight. */
export type Seating = Record<string, (string | null)[]>;

/**
 * Gives a passenger to every held seat.
 *
 * @param before the seating so far. Whoever has a seat keeps it, so the names that are typed already stay right
 */
export function seatingFor(flights: HeldFlight[], before: Seating): Seating {
  const rows = flights.map(({ flight, holds }) => {
    const held = holds.map((hold) => hold.holdId);
    const row = (before[flight.code] ?? []).map((id) => (id && held.includes(id) ? id : null));
    for (const id of held) {
      if (row.includes(id)) continue;
      const empty = row.indexOf(null);
      row[empty === -1 ? row.length : empty] = id;
    }
    return [flight.code, row] as const;
  });
  const passengers = Math.max(0, ...rows.map(([, row]) => row.length));
  return Object.fromEntries(
    rows.map(([code, row]) => [code, Array.from({ length: passengers }, (_, index) => row[index] ?? null)]),
  );
}

/** Two passengers change places on one flight. A null means that somebody was not on it. */
export function changePlaces(seating: Seating, flight: string, passenger: number, wanted: string | null): Seating {
  const row = [...(seating[flight] ?? [])];
  const other = row.indexOf(wanted);
  if (other === -1) return seating;
  row[other] = row[passenger] ?? null;
  row[passenger] = wanted;
  return { ...seating, [flight]: row };
}

/** The passengers who have at least one seat, by their place in the seating. */
export function travellers(seating: Seating): number[] {
  const rows = Object.values(seating);
  return (rows[0] ?? []).flatMap((_, index) => (rows.some((row) => row[index]) ? [index] : []));
}
