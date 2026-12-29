import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAirports } from "../../airports";
import { type Flight, fetchTimetable } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { Page } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { dayOf, formatDay } from "../../format";
import { FlightRow } from "./FlightRow";

const routeOf = (flight: Flight) => `${flight.origin}-${flight.destination}`;

export function Timetable() {
  const timetable = useQuery({ queryKey: ["timetable"], queryFn: ({ signal }) => fetchTimetable(signal) });
  const airports = useAirports();
  const [route, setRoute] = useState("");

  const cities = new Map(airports.data?.map((airport) => [airport.code, airport.city]));
  const city = (code: string) => cities.get(code) ?? code;

  const flights = timetable.data ?? [];
  const routes = [...new Set(flights.map(routeOf))].sort();
  // The chosen route can disappear, when its last flight is archived
  const chosen = routes.includes(route) ? route : "";
  const shown = flights.filter((flight) => !chosen || routeOf(flight) === chosen);
  const days = [...new Set(shown.map((flight) => dayOf(flight.departure)))].sort();

  return (
    <Page title="Flights" intro="Every flight that has not departed. Times are local to each airport.">
      <Notice />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <ButtonLink to="/admin/flights/new">New flight</ButtonLink>
        {routes.length > 1 && (
          <label className="font-medium">
            Route
            <select
              value={chosen}
              onChange={(event) => setRoute(event.target.value)}
              className="mt-1.5 block h-11 rounded-lg border border-field bg-white px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-aegean"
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
      </div>

      {timetable.isPending && <p className="mt-6">Loading flights...</p>}
      {timetable.isError && (
        <div className="mt-6">
          <Problem error={timetable.error} retry={() => timetable.refetch()} busy={timetable.isFetching} />
        </div>
      )}
      {timetable.isSuccess && flights.length === 0 && <p className="mt-6">There are no upcoming flights.</p>}

      {days.map((day) => (
        <section key={day} className="mt-8">
          <h2 className="border-b border-line pb-2 text-lg font-semibold">{formatDay(day)}</h2>
          <ul className="divide-y divide-line">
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
    </Page>
  );
}
