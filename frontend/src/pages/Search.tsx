import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { z } from "zod";
import { useAirports } from "../airports";
import { type Account, type FlightSearch, type SearchResult, searchFlights } from "../api";
import { Button, ButtonLink } from "../components/Button";
import { Field, SelectField } from "../components/Field";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { Problem } from "../components/Problem";
import { addDays, formatDay, formatDuration, formatPrice, localDay, timeOf } from "../format";

const schema = z
  .object({
    from: z.string().min(1, "Choose an airport."),
    to: z.string().min(1, "Choose an airport."),
    date: z.iso.date("Choose a date."),
  })
  .refine((search) => search.from !== search.to, { path: ["to"], message: "Choose a different airport." });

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
    <section className="mt-8 border-t border-line pt-6" aria-live="polite">
      <h2 className="text-lg font-semibold">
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
  const values = {
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    date: params.get("date") ?? localDay(1),
  };
  const search = schema.safeParse(values);

  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    // The form follows the address, for example after "Next day"
    values,
  });
  const { errors } = formState;

  const city = (code: string) => airports.data?.find((airport) => airport.code === code)?.city ?? code;
  const options = airports.data?.map((airport) => (
    <option key={airport.code} value={airport.code}>
      {airport.city} ({airport.code})
    </option>
  ));

  return (
    <Page title={`Welcome, ${account.fullName}`} intro="Choose a route and a day to see the flights with free seats.">
      <Notice />
      {airports.isPending && <p>Loading airports...</p>}
      {airports.isError && (
        <Problem error={airports.error} retry={() => airports.refetch()} busy={airports.isFetching} />
      )}
      {airports.isSuccess && (
        <form onSubmit={handleSubmit((form) => setParams(form))} noValidate className="grid gap-5 sm:grid-cols-3">
          <SelectField label="From" registration={register("from")} error={errors.from}>
            <option value="">Choose</option>
            {options}
          </SelectField>
          <SelectField label="To" registration={register("to")} error={errors.to}>
            <option value="">Choose</option>
            {options}
          </SelectField>
          <Field label="Date" type="date" min={localDay(0)} registration={register("date")} error={errors.date} />
          <div className="sm:col-span-3">
            <Button type="submit">Search flights</Button>
          </div>
        </form>
      )}
      {search.success && <Results search={search.data} city={city} />}
    </Page>
  );
}
