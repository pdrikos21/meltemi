import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { type Checkout, fetchCheckout, type Hold, type SearchResult, timeLeft } from "../../api";
import { dayOf } from "../../format";

const REFRESH = 30_000;

export const allHolds = (checkout: Checkout) => checkout.flights.flatMap((flight) => flight.holds);

/** The hold that ends before all the others. */
export const firstToEnd = (holds: Hold[]) => holds.toSorted((a, b) => a.expiresAt.localeCompare(b.expiresAt))[0];

type Route = { from: string; to: string; date: string };

/** True when a search looks for the way back from a flight. */
export const goesBack = (flight: SearchResult, { from, to, date }: Route) =>
  flight.origin === to && flight.destination === from && dayOf(flight.arrival) <= date;

/** Every seat that waits for payment, on any flight. The API remembers them, so they survive a closed browser. */
export function useCheckout() {
  return useQuery({
    queryKey: ["checkout"],
    queryFn: ({ signal }) => fetchCheckout(signal),
    refetchInterval: ({ state: { data } }) => {
      const next = data && firstToEnd(allHolds(data));
      // With nothing to wait for, only a new hold can change the answer, and that one asks again by itself
      return next ? Math.min(REFRESH, Math.max(500, timeLeft(next, data, Date.now()) + 100)) : false;
    },
  });
}

/** The seats whose time ended by itself while the passenger was looking, and a way to forget them. */
export function useEndedSeats(holds: Hold[] | undefined, now: string | undefined): [string[], () => void] {
  const [ended, setEnded] = useState<string[]>([]);
  const before = useRef<Hold[]>([]);
  useEffect(() => {
    if (!holds || !now) return;
    const gone = before.current.filter(
      (hold) => hold.expiresAt <= now && !holds.some(({ holdId }) => holdId === hold.holdId),
    );
    before.current = holds;
    if (gone.length > 0) setEnded(gone.map((hold) => hold.seat));
  }, [holds, now]);
  return [ended, () => setEnded([])];
}
