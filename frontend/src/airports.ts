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
