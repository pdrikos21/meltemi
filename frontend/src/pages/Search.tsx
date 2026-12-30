import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { useAirports, useCity } from "../airports";
import { type Account, type FlightSearch, type SearchResult, searchFlights } from "../api";
import { firstName } from "../components/AccountMenu";
import { ButtonLink } from "../components/Button";
import { Hero } from "../components/Hero";
import { Notice } from "../components/Notice";
import { useTitle } from "../components/Page";
import { Problem } from "../components/Problem";
import { addDays, formatDay, formatDuration, formatPrice, localDay, timeOf } from "../format";
import { Explore } from "./Explore";
import { SearchBar } from "./SearchBar";
import { searchSchema } from "./searchRules";

function seatsText(seats: number): string {
  if (seats === 1) return "Last seat";
  return seats < 10 ? `Only ${seats} seats left` : `${seats} seats free`;
}

function Result({ flight }: { flight: SearchResult }) {
  return (
    <li className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 py-5">
      <h3 className="text-xl font-semibold tabular-nums">
        {timeOf(flight.departure)} to {timeOf(flight.arrival)}
      </h3>
      <p className="text-right text-xl font-semibold tabular-nums">{formatPrice(flight.priceCents)}</p>
      <p className="text-sm text-deep/75">
        <span>{flight.code}</span>, {formatDuration(flight.durationMinutes)}
      </p>
      <p className={`text-right text-sm ${flight.availableSeats < 10 ? "font-medium text-red-700" : "text-deep/75"}`}>
        {seatsText(flight.availableSeats)}
      </p>
      <div className="col-span-2 mt-2">
        <ButtonLink to={`/flights/${flight.code}/seats`} secondary label={`Choose a seat on ${flight.code}`}>
          Choose a seat
        </ButtonLink>
      </div>
    </li>
  );
}

function Results({ search, city }: { search: FlightSearch; city: (code: string) => string }) {
  const flights = useQuery({
    queryKey: ["flights", search],
    queryFn: ({ signal }) => searchFlights(search, signal),
  });

  const day = (offset: number) => `/?${new URLSearchParams({ ...search, date: addDays(search.date, offset) })}`;
  const link = "inline-flex min-h-11 items-center font-medium text-aegean underline underline-offset-4";

  return (
    <section className="appear mt-8 rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10" aria-live="polite">
      <h2 className="text-2xl font-bold tracking-tight">
        {city(search.from)} to {city(search.to)}
      </h2>
      <p className="mt-1">{formatDay(search.date)}. Times are local to each airport.</p>
      <div className="mt-2 flex gap-6">
        {search.date > localDay(0) && (
          <Link to={day(-1)} className={link}>
            Previous day
          </Link>
        )}
        <Link to={day(1)} className={link}>
          Next day
        </Link>
      </div>

      {flights.isPending && <p className="mt-4">Searching...</p>}
      {flights.isError && (
        <div className="mt-4">
          <Problem error={flights.error} retry={() => flights.refetch()} busy={flights.isFetching} />
        </div>
      )}
      {flights.isSuccess && flights.data.length === 0 && (
        <p className="mt-4">No flights with free seats on this day. Try another one.</p>
      )}
      {flights.isSuccess && flights.data.length > 0 && (
        <ul className="divide-y divide-line">
          {flights.data.map((flight) => (
            <Result key={flight.code} flight={flight} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function Search({ account }: { account: Account }) {
  // The search lives in the address, so the back button and shared links work
  const [params, setParams] = useSearchParams();
  const airports = useAirports();
  const city = useCity();
  const values = {
    from: params.get("from") ?? "ATH",
    to: params.get("to") ?? "",
    date: params.get("date") ?? localDay(1),
  };
  const search = searchSchema.safeParse(values);
  useTitle("Flights");

  return (
    <main className="flex-1 pb-16">
      <Hero>
        <p className="text-xl font-medium">Welcome back, {firstName(account.fullName)}</p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-7xl">Where to next?</h1>
      </Hero>
      <div className="relative mx-auto -mt-20 max-w-7xl px-4 sm:-mt-24 sm:px-6">
        <div className="appear-later">
          {airports.isSuccess ? (
            <SearchBar airports={airports.data} values={values} onSearch={(form) => setParams(form)} />
          ) : (
            <div className="rounded-2xl bg-white p-6 shadow-xl shadow-aegean/15">
              {airports.isError ? (
                <Problem error={airports.error} retry={() => airports.refetch()} busy={airports.isFetching} />
              ) : (
                <p>Loading airports...</p>
              )}
            </div>
          )}
        </div>
        <div className="mt-6 empty:hidden">
          <Notice />
        </div>
        {search.success ? <Results search={search.data} city={city} /> : <Explore signedIn />}
      </div>
    </main>
  );
}
