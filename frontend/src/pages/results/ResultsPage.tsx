import { useQuery } from "@tanstack/react-query";
import { CalendarX2, Info } from "lucide-react";
import { type ReactNode, useState } from "react";
import { HUB, useCity } from "../../airports";
import { type FlightSearch, searchFlights } from "../../api";
import { useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { t } from "../../language";
import { goesBack, useCheckout } from "../bookings/useCheckout";
import { Banner } from "./Banner";
import { DayStrip } from "./DayStrip";
import { CardSkeleton, FlightCard } from "./FlightCard";

type Props = {
  search: FlightSearch;
  /** the form that changes the search, which gets a function that closes it */
  children: (close: () => void) => ReactNode;
};

export function ResultsPage({ search, children }: Props) {
  const [editing, setEditing] = useState(false);
  const city = useCity();
  const flights = useQuery({
    queryKey: ["flights", search.from, search.to, search.date],
    queryFn: ({ signal }) => searchFlights(search.from, search.to, search.date, signal),
  });
  // On a return trip, the first flight already waits for payment
  const checkout = useCheckout();
  const isReturn = checkout.data?.flights.some(({ flight }) => goesBack(flight, search)) ?? false;
  useTitle(t("{{from}} to {{to}}", { from: city(search.from), to: city(search.to) }));

  return (
    <main className="flex-1 pb-16">
      <Banner
        search={search}
        city={city}
        isReturn={isReturn}
        searching={flights.isPending}
        editing={editing}
        onEdit={() => setEditing(!editing)}
      />
      <div className="relative mx-auto -mt-12 max-w-7xl px-4 sm:px-6">
        {editing && <div className="appear mb-6">{children(() => setEditing(false))}</div>}
        <DayStrip search={search} />

        <section className="mt-10" aria-live="polite" aria-busy={flights.isPending}>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("Available flights")}</h2>
            <p className="flex items-center gap-2 text-deep/75">
              <Info className="size-5" aria-hidden="true" />
              {t("All times are local")}
            </p>
          </div>

          <div className="mt-6">
            {flights.isPending && (
              <>
                <p className="sr-only">{t("Searching...")}</p>
                <CardSkeleton />
              </>
            )}
            {flights.isError && (
              <div className="rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10">
                <Problem error={flights.error} retry={() => flights.refetch()} busy={flights.isFetching} />
              </div>
            )}
            {flights.isSuccess && flights.data.length === 0 && (
              <div className="appear rounded-2xl bg-white px-6 py-14 text-center shadow-lg shadow-aegean/10">
                <CalendarX2 className="mx-auto size-12 text-aegean" strokeWidth={1.5} aria-hidden="true" />
                <p className="mt-4 text-2xl font-semibold">{t("No flights with free seats")}</p>
                <p className="mt-1 text-deep/75">
                  {[search.from, search.to].includes(HUB)
                    ? t("Try another day, or edit your search.")
                    : t("Our flights start or end in {{city}}, so choose it on one side.", { city: city(HUB) })}
                </p>
              </div>
            )}
            {flights.isSuccess && flights.data.length > 0 && (
              <ul className="grid gap-6">
                {flights.data.map((flight) => (
                  <FlightCard key={flight.code} flight={flight} back={search.back} city={city} />
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
