import { useQuery } from "@tanstack/react-query";
import {
  Armchair,
  CalendarClock,
  CalendarPlus,
  Euro,
  type LucideIcon,
  RadioTower,
  ReceiptEuro,
  Ticket,
  Timer,
  Undo2,
  UserPlus,
  Wallet,
} from "lucide-react";
import { Link } from "react-router";
import { useCity } from "../../airports";
import { type Account, fetchReport, fetchTimetable, type Flight, type Report } from "../../api";
import { firstName } from "../../components/AccountMenu";
import { useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { dayOf, formatNumber, formatPercent, formatPrice, shortDay, timeOf } from "../../format";
import { t } from "../../language";
import { Occupancy } from "./Occupancy";

const total = (flights: Flight[], value: (flight: Flight) => number) =>
  flights.reduce((sum, flight) => sum + value(flight), 0);

function Tile({ label, value, note, icon: Icon }: { label: string; value: string; note?: string; icon: LucideIcon }) {
  return (
    <div className="relative rounded-2xl bg-white p-5 pl-21 shadow-lg shadow-aegean/10">
      <dt className="text-deep/75">
        <span className="absolute top-1/2 left-5 -translate-y-1/2 rounded-xl bg-foam p-3 text-aegean">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        {label}
      </dt>
      <dd className="text-2xl font-bold tracking-tight tabular-nums">{value}</dd>
      {note && <dd className="text-sm text-deep/75 tabular-nums">{note}</dd>}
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
        <Tile
          label={t("Value of sold seats")}
          value={formatPrice(total(flights, (flight) => flight.soldCents))}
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

/** Every sale since the first day. The numbers above are only about the flights that have not departed. */
function Money({ report: { sold, refunded, upcoming } }: { report: Report }) {
  const full = upcoming.seats === 0 ? 0 : upcoming.booked / upcoming.seats;
  return (
    <section className="mt-10" aria-labelledby="money">
      <h2 id="money" className="text-2xl font-bold tracking-tight">
        {t("Sales and refunds since the first day")}
      </h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile
          label={t("Sales")}
          value={formatPrice(sold.cents)}
          note={t("Tickets: {{number}}", { number: formatNumber(sold.count) })}
          icon={ReceiptEuro}
        />
        <Tile
          label={t("Refunds")}
          value={formatPrice(refunded.cents)}
          note={t("Tickets: {{number}}", { number: formatNumber(refunded.count) })}
          icon={Undo2}
        />
        <Tile
          label={t("What remains")}
          value={formatPrice(sold.cents - refunded.cents)}
          note={t("Tickets: {{number}}", { number: formatNumber(sold.count - refunded.count) })}
          icon={Wallet}
        />
        <Tile
          label={t("Occupancy")}
          value={formatPercent(full)}
          note={t("{{number}} of {{all}} seats", { number: formatNumber(upcoming.booked), all: formatNumber(upcoming.seats) })}
          icon={Armchair}
        />
      </dl>
    </section>
  );
}

const SHORTCUTS = [
  { to: "/admin/flights", text: "Timetable", icon: CalendarClock },
  { to: "/admin/control", text: "Control room", icon: RadioTower },
  { to: "/admin/flights/new", text: "New flight", icon: CalendarPlus },
  { to: "/admin/users/new", text: "Add administrator", icon: UserPlus },
] as const;

/** What an administrator sees first. The numbers come from the same list as the timetable. */
export function Dashboard({ account }: { account: Account }) {
  const timetable = useQuery({ queryKey: ["timetable"], queryFn: ({ signal }) => fetchTimetable(signal) });
  const report = useQuery({ queryKey: ["report"], queryFn: ({ signal }) => fetchReport(signal) });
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
      {report.data && <Money report={report.data} />}
      {report.isError && (
        <div className="mt-8">
          <Problem error={report.error} retry={() => report.refetch()} busy={report.isFetching} />
        </div>
      )}
    </main>
  );
}
