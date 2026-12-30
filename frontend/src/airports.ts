import { useQuery } from "@tanstack/react-query";
import { fetchAirports } from "./api";

export function useAirports() {
  return useQuery({
    queryKey: ["airports"],
    queryFn: ({ signal }) => fetchAirports(signal),
    // The list changes only with a new version of the API
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** Turns ATH into Athens, or leaves the code while the list is loading. */
export function useCity(): (airport: string) => string {
  const { data } = useAirports();
  return (airport) => data?.find((one) => one.code === airport)?.city ?? airport;
}
