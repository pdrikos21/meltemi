import { useQuery } from "@tanstack/react-query";
import { fetchSeats, type SeatMap, timeLeft } from "../../api";

const REFRESH = 5_000;

/** Asks again every five seconds, or sooner when one of my holds ends before that. */
function nextRefresh(map: SeatMap | undefined): number {
  if (!map) return REFRESH;
  const ends = map.myHolds.map((hold) => timeLeft(hold, map, Date.now()) + 100);
  return Math.max(500, Math.min(REFRESH, ...ends));
}

/** The cabin of a flight and my holds in it, never older than a few seconds. */
export function useSeats(flightCode: string) {
  return useQuery({
    queryKey: ["seats", flightCode],
    queryFn: ({ signal }) => fetchSeats(flightCode, signal),
    refetchInterval: (query) => nextRefresh(query.state.data),
  });
}
