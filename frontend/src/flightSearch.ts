import { useQuery } from "@tanstack/react-query";
import { useAirports } from "./airports";

/** Small letters without accents. The last letter of a Greek word becomes like the others too. */
export const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("\u03c2", "\u03c3");

/** True when every word of the question is somewhere in the texts, in any order. Nothing typed finds everything. */
export function matches(question: string, texts: string[]): boolean {
  const all = plain(texts.join(" "));
  return plain(question)
    .split(/\s+/)
    .every((word) => all.includes(word));
}

/** Everything that somebody may type for an airport: its code, and the name of its city in both languages. */
export function useAirportNames(): (airport: string) => string {
  const { data: airports } = useAirports();
  // A page in English does not know the Greek names, and people type them anyway
  const { data: greek } = useQuery({
    queryKey: ["greekCities"],
    queryFn: async (): Promise<Record<string, string>> => (await import("./greekCities")).default,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const names = new Map(
    airports?.map(({ code, english }) => [code, `${code} ${english} ${greek?.[english] ?? ""}`]),
  );
  return (airport) => names.get(airport) ?? airport;
}
