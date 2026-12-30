import { useQuery } from "@tanstack/react-query";
import { type Airport, fetchAirports } from "./api";
import { t, type Words } from "./language";

/** The API writes the cities in English, and a city that nobody has translated stays so. */
const inOurLanguage = (airports: Airport[]) =>
  airports.map((airport) => ({ ...airport, city: t(airport.city as Words) }));

export function useAirports() {
  return useQuery({
    queryKey: ["airports"],
    queryFn: ({ signal }) => fetchAirports(signal),
    // The list changes only with a new version of the API
    staleTime: Number.POSITIVE_INFINITY,
    // A new function on every drawing, so a change of the language is seen
    select: (airports) => inOurLanguage(airports),
  });
}

/** Turns ATH into Athens, or leaves the code while the list is loading. */
export function useCity(): (airport: string) => string {
  const { data } = useAirports();
  return (airport) => data?.find((one) => one.code === airport)?.city ?? airport;
}
