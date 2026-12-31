import { useQuery } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { useAirports } from "../../airports";
import { type Flight, fetchTimetable } from "../../api";
import { ButtonLink } from "../../components/Button";
import { useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { dayOf, formatDay } from "../../format";
import { t } from "../../language";
import { FlightRow } from "./FlightRow";

const SELECT =
  "mt-1.5 block h-12 w-full rounded-xl border border-field bg-white px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-aegean";

const routeOf = (flight: Flight) => `${flight.origin}-${flight.destination}`;

export function Timetable() {
  const timetable = useQuery({ queryKey: ["timetable"], queryFn: ({ signal }) => fetchTimetable(signal) });
  const airports = useAirports();
  const [route, setRoute] = useState("");
  const [day, setDay] = useState("");
  useTitle(t("Timetable"));

  const cities = new Map(airports.data?.map((airport) => [airport.code, airport.city]));
  const city = (code: string) => cities.get(code) ?? code;
  function routeText(route: string) {
    const [from = "", to = ""] = route.split("-").map(city);
    return t("{{from}} to {{to}}", { from, to });
  }

  const flights = timetable.data ?? [];
  const routes = [...new Set(flights.map(routeOf))].toSorted((a, b) => routeText(a).localeCompare(routeText(b)));
  // The chosen route can disappear, when its last flight is archived
  const chosen = routes.includes(route) ? route : "";
  const onRoute = flights.filter((flight) => !chosen || routeOf(flight) === chosen);
  const allDays = [...new Set(onRoute.map((flight) => dayOf(flight.departure)))].sort();
  // One route fits on the page with all of its days. The whole network fits only day by day
  const days = chosen ? allDays : [allDays.includes(day) ? day : allDays[0]].filter((one) => one !== undefined);
  const shown = onRoute.filter((flight) => days.includes(dayOf(flight.departure)));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t("Timetable")}</h1>
          <p className="mt-2 text-lg text-deep/75">{t("Every flight that has not departed. Times are local to each airport.")}</p>
        </div>
        <ButtonLink to="/admin/flights/new">
          <CalendarPlus className="size-5" aria-hidden="true" />
          {t("New flight")}
        </ButtonLink>
      </div>
      {routes.length > 1 && (
        <div className="mt-6 grid max-w-3xl gap-5 sm:grid-cols-2">
          <label className="block font-medium">
            {t("Route")}
            <select value={chosen} onChange={(event) => setRoute(event.target.value)} className={SELECT}>
              <option value="">{t("All routes")}</option>
              {routes.map((key) => (
                <option key={key} value={key}>
                  {routeText(key)}
                </option>
              ))}
            </select>
          </label>
          {!chosen && allDays.length > 1 && (
            <label className="block font-medium">
              {t("Day")}
              <select value={days[0]} onChange={(event) => setDay(event.target.value)} className={SELECT}>
                {allDays.map((one) => (
                  <option key={one} value={one}>
                    {formatDay(one)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {timetable.isPending && <p className="mt-6">{t("Loading flights...")}</p>}
      {timetable.isError && (
        <div className="mt-6">
          <Problem error={timetable.error} retry={() => timetable.refetch()} busy={timetable.isFetching} />
        </div>
      )}
      {timetable.isSuccess && flights.length === 0 && <p className="mt-6">{t("There are no upcoming flights.")}</p>}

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
                  route={routeText(routeOf(flight))}
                />
              ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
