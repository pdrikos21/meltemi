import type { Flight } from "../../api";

/** How full a flight is. The numbers stand beside it in words, so the bar is only for a quick look. */
export function Occupancy({ flight }: { flight: Flight }) {
  const all = flight.availableSeats + flight.heldSeats + flight.bookedSeats;
  const width = (seats: number) => ({ width: `${(seats / all) * 100}%` });
  return (
    <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-line">
      <span className="bg-aegean" style={width(flight.bookedSeats)} />
      <span className="bg-amber-400" style={width(flight.heldSeats)} />
    </div>
  );
}
