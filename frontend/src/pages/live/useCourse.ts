import { useQuery } from "@tanstack/react-query";
import { fetchCourse } from "../../api";
import { useRefresh } from "../../world";

/** Where one flight is right now, read again and again. */
export function useCourse(code: string) {
  return useQuery({
    queryKey: ["course", code],
    queryFn: ({ signal }) => fetchCourse(code, signal),
    refetchInterval: useRefresh(),
  });
}
