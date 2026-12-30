import { useQuery } from "@tanstack/react-query";
import { fetchSeats, type SeatMap, timeLeft } from "../../api";

const REFRESH = 5_000;
/** Only a safety net, for a connection that died without telling anybody */
const REFRESH_WHEN_LIVE = 30_000;

/** The usual pause, or less when one of my holds ends before that. */
function nextRefresh(map: SeatMap | undefined, pause: number): number {
  if (!map) return REFRESH;
  const ends = map.myHolds.map((hold) => timeLeft(hold, map, Date.now()) + 100);
  return Math.max(500, Math.min(pause, ...ends));
}

/**
 * The cabin of a flight and my holds in it, never older than a few seconds.
 *
 * @param live true while somebody tells us about every change
 */
export function useSeats(flightCode: string, live = false) {
  return useQuery({
    queryKey: ["seats", flightCode],
    queryFn: ({ signal }) => fetchSeats(flightCode, signal),
    refetchInterval: (query) => nextRefresh(query.state.data, live ? REFRESH_WHEN_LIVE : REFRESH),
  });
}
