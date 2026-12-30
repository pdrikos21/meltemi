import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CalendarPlus, Euro, type LucideIcon, Ticket, Timer, UserPlus } from "lucide-react";
import { Link } from "react-router";
import { useCity } from "../../airports";
import { type Account, fetchTimetable, type Flight } from "../../api";
import { firstName } from "../../components/AccountMenu";
import { useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { dayOf, formatNumber, formatPrice, shortDay, timeOf } from "../../format";
import { t } from "../../language";
import { Occupancy } from "./Occupancy";

const total = (flights: Flight[], value: (flight: Flight) => number) =>
  flights.reduce((sum, flight) => sum + value(flight), 0);

function Tile({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10">
      <span className="rounded-xl bg-foam p-3 text-aegean">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div>
        <dt className="text-deep/75">{label}</dt>
        <dd className="text-2xl font-bold tracking-tight tabular-nums">{value}</dd>
      </div>
    </div>
  );
}

function Numbers({ flights }: { flights: Flight[] }) {
  const city = useCity();
  return (
    <>
      <dl className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label={t("Upcoming flights")} value={formatNumber(flights.length)} icon={CalendarClock} />
        <Tile label={t("Seats sold")} value={formatNumber(total(flights, (flight) => flight.bookedSeats))} icon={Ticket} />
        <Tile label={t("Seats held now")} value={formatNumber(total(flights, (flight) => flight.heldSeats))} icon={Timer} />
        {/* Exact, because the price of a flight cannot change after its first passenger */}
        <Tile
          label={t("Value of sold seats")}
          value={formatPrice(total(flights, (flight) => flight.bookedSeats * flight.priceCents))}
          icon={Euro}
        />
      </dl>
      <section className="mt-10" aria-labelledby="next-departures">
        <h2 id="next-departures" className="text-2xl font-bold tracking-tight">
          {t("Next departures")}
        </h2>
        {flights.length === 0 && <p className="mt-4">{t("There are no upcoming flights.")}</p>}
        <ul className="mt-4 divide-y divide-line rounded-2xl bg-white px-5 shadow-lg shadow-aegean/10 sm:px-6">
          {flights.slice(0, 6).map((flight) => {
            const { weekday, date } = shortDay(dayOf(flight.departure));
            return (
              <li key={flight.code} className="grid items-center gap-x-6 gap-y-2 py-4 sm:grid-cols-[11rem_1fr_14rem]">
                <p className="text-deep/75 tabular-nums">
                  {weekday} {date}, {timeOf(flight.departure)}
                </p>
                <p className="font-semibold">
                  {t("{{from}} to {{to}}", { from: city(flight.origin), to: city(flight.destination) })}
                </p>
                <div>
                  <Occupancy flight={flight} />
                  <p className="mt-1.5 text-sm text-deep/75 tabular-nums">
                    {t("{{sold}} sold, {{free}} free", { sold: flight.bookedSeats, free: flight.availableSeats })}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

const SHORTCUTS = [
  { to: "/admin/flights", text: "Timetable", icon: CalendarClock },
  { to: "/admin/flights/new", text: "New flight", icon: CalendarPlus },
  { to: "/admin/users/new", text: "Add administrator", icon: UserPlus },
] as const;

/** What an administrator sees first. The numbers come from the same list as the timetable. */
export function Dashboard({ account }: { account: Account }) {
  const timetable = useQuery({ queryKey: ["timetable"], queryFn: ({ signal }) => fetchTimetable(signal) });
  useTitle(t("Overview"));
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-10 pb-16 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t("Welcome, {{name}}", { name: firstName(account.fullName) })}</h1>
      <nav aria-label={t("Shortcuts")} className="mt-6 flex flex-wrap gap-3">
        {SHORTCUTS.map(({ to, text, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="inline-flex min-h-12 items-center gap-3 rounded-xl border border-aegean bg-white px-5 font-semibold text-aegean hover:bg-foam focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean"
          >
            <Icon className="size-5" aria-hidden="true" />
            {t(text)}
          </Link>
        ))}
      </nav>
      {timetable.data ? (
        <Numbers flights={timetable.data} />
      ) : (
        <div className="mt-8">
          {timetable.isError ? (
            <Problem error={timetable.error} retry={() => timetable.refetch()} busy={timetable.isFetching} />
          ) : (
            <p>{t("Loading the flights...")}</p>
          )}
        </div>
      )}
    </main>
  );
}
