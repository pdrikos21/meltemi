import { useQuery } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { useAirports } from "../../airports";
import { type Flight, fetchTimetable } from "../../api";
import { ButtonLink } from "../../components/Button";
import { useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { dayOf, formatDay } from "../../format";
import { FlightRow } from "./FlightRow";

const routeOf = (flight: Flight) => `${flight.origin}-${flight.destination}`;

export function Timetable() {
  const timetable = useQuery({ queryKey: ["timetable"], queryFn: ({ signal }) => fetchTimetable(signal) });
  const airports = useAirports();
  const [route, setRoute] = useState("");
  useTitle("Timetable");

  const cities = new Map(airports.data?.map((airport) => [airport.code, airport.city]));
  const city = (code: string) => cities.get(code) ?? code;

  const flights = timetable.data ?? [];
  const routes = [...new Set(flights.map(routeOf))].sort();
  // The chosen route can disappear, when its last flight is archived
  const chosen = routes.includes(route) ? route : "";
  const shown = flights.filter((flight) => !chosen || routeOf(flight) === chosen);
  const days = [...new Set(shown.map((flight) => dayOf(flight.departure)))].sort();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Timetable</h1>
          <p className="mt-2 text-lg text-deep/75">Every flight that has not departed. Times are local to each airport.</p>
        </div>
        <ButtonLink to="/admin/flights/new">
          <CalendarPlus className="size-5" aria-hidden="true" />
          New flight
        </ButtonLink>
      </div>
      {routes.length > 1 && (
        <label className="mt-6 block max-w-sm font-medium">
          Route
          <select
            value={chosen}
            onChange={(event) => setRoute(event.target.value)}
            className="mt-1.5 block h-12 w-full rounded-xl border border-field bg-white px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-aegean"
          >
            <option value="">All routes</option>
            {routes.map((key) => (
              <option key={key} value={key}>
                {key.split("-").map(city).join(" to ")}
              </option>
            ))}
          </select>
        </label>
      )}

      {timetable.isPending && <p className="mt-6">Loading flights...</p>}
      {timetable.isError && (
        <div className="mt-6">
          <Problem error={timetable.error} retry={() => timetable.refetch()} busy={timetable.isFetching} />
        </div>
      )}
      {timetable.isSuccess && flights.length === 0 && <p className="mt-6">There are no upcoming flights.</p>}

      {days.map((day) => (
        <section key={day} className="mt-10">
          <h2 className="text-2xl font-bold tracking-tight">{formatDay(day)}</h2>
          <ul className="mt-4 grid gap-4">
            {shown
              .filter((flight) => dayOf(flight.departure) === day)
              .map((flight) => (
                <FlightRow
                  key={flight.code}
                  flight={flight}
                  route={`${city(flight.origin)} to ${city(flight.destination)}`}
                />
              ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
