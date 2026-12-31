import { useQuery } from "@tanstack/react-query";
import { type Airport, fetchAirborne, type FlightCourse } from "../../api";
import { useRefresh } from "../../world";

/** A flight whose two airports are known */
export type OnMap = FlightCourse & { from: Airport; to: Airport };

/** The flights that are in the air, read again and again. */
export function useAirborne(airports: Airport[], enabled = true) {
  const airborne = useQuery({
    queryKey: ["airborne"],
    queryFn: ({ signal }) => fetchAirborne(signal),
    refetchInterval: useRefresh(),
    enabled,
  });
  const byCode = new Map(airports.map((airport) => [airport.code, airport]));
  const flights = (airborne.data ?? []).flatMap((course): OnMap[] => {
    const [from, to] = [byCode.get(course.flight.origin), byCode.get(course.flight.destination)];
    return from && to ? [{ ...course, from, to }] : [];
  });
  return { airborne, flights };
}
