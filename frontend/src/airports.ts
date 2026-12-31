import { useQuery } from "@tanstack/react-query";
import { type Airport, type Area, fetchAirports } from "./api";
import { language, t, type Words } from "./language";

/** Every flight of the timetable starts or ends here. */
export const HUB = "ATH";

/** The parts of the world, in the order in which the lists show them. */
export const AREAS: { area: Area; text: Words }[] = [
  { area: "GREECE", text: "Greece" },
  { area: "EUROPE", text: "Europe" },
  { area: "AFRICA", text: "Africa" },
  { area: "ASIA", text: "Asia" },
  { area: "AMERICAS", text: "Americas" },
  { area: "OCEANIA", text: "Oceania" },
];

/** The API writes the cities in English, and a city that nobody has translated stays so. */
const inOurLanguage = (airports: Airport[]) =>
  airports
    .map((airport) => ({ ...airport, english: airport.city, city: t(airport.city as Words) }))
    .toSorted((a, b) => a.city.localeCompare(b.city, language()));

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
