import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Gem, type LucideIcon, PiggyBank } from "lucide-react";
import { type ComponentProps, useId } from "react";
import { Link, useSearchParams } from "react-router";
import { useAirports, useCity } from "../../airports";
import { type Booking, fetchBookings, fetchExtremes, type HistoryFilter } from "../../api";
import { DestinationArt } from "../../art/DestinationArt";
import { Photo } from "../../art/Photo";
import { ButtonLink } from "../../components/Button";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { dayOf, formatDay, formatMoment, formatPrice, timeOf } from "../../format";
import { BookingState } from "./BookingState";

function Choice({ label, ...select }: ComponentProps<"select"> & { label: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <select
        id={id}
        {...select}
        className="mt-1.5 block h-12 w-full rounded-xl border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean"
      />
    </div>
  );
}

/** One end of the history by price. */
function Extreme({ label, icon: Icon, booking }: { label: string; icon: LucideIcon; booking: Booking }) {
  const city = useCity();
  return (
    <div className="flex items-start gap-4 rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10">
      <span className="rounded-xl bg-foam p-3 text-aegean">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div>
        <dt className="text-deep/75">{label}</dt>
        <dd>
          <span className="block text-3xl font-bold tracking-tight tabular-nums">{formatPrice(booking.priceCents)}</span>
          <Link
            to={`/bookings/${booking.code}`}
            className="inline-flex min-h-11 items-center font-medium text-aegean underline underline-offset-4"
          >
            {city(booking.origin)} to {city(booking.destination)}, {booking.seat}
          </Link>
          {booking.status === "CANCELLED" && (
            <div>
              <BookingState booking={booking} />
            </div>
          )}
        </dd>
      </div>
    </div>
  );
}

function Row({ booking }: { booking: Booking }) {
  const city = useCity();
  return (
    <li className="appear grid overflow-hidden rounded-2xl bg-white shadow-lg shadow-aegean/10 sm:grid-cols-[13rem_1fr]">
      <div className={`relative h-28 sm:h-auto ${booking.status === "CANCELLED" ? "grayscale" : ""}`}>
        <Photo name={booking.destination}>
          <DestinationArt airport={booking.destination} />
        </Photo>
      </div>
      <div className="flex flex-col gap-3 p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-4 text-xl font-bold tracking-tight sm:text-2xl">
          <h3>
            {city(booking.origin)} to {city(booking.destination)}
          </h3>
          <p className="tabular-nums">{formatPrice(booking.priceCents)}</p>
        </div>
        <div>
          <p>
            {formatDay(dayOf(booking.departure))}, {timeOf(booking.departure)}, seat {booking.seat}
          </p>
          <p className="mt-1 text-sm text-deep/75">Booked on {formatMoment(booking.bookedAt)}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <BookingState booking={booking} />
          <Link
            to={`/bookings/${booking.code}`}
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean"
          >
            Ticket {booking.code}
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </li>
  );
}

function History({ filter }: { filter: HistoryFilter }) {
  const city = useCity();
  const bookings = useQuery({
    queryKey: ["bookings", "list", filter],
    queryFn: ({ signal }) => fetchBookings(filter, signal),
  });

  if (bookings.isPending) return <p className="mt-6">Loading your bookings...</p>;
  if (bookings.isError) {
    return (
      <div className="mt-6">
        <Problem error={bookings.error} retry={() => bookings.refetch()} busy={bookings.isFetching} />
      </div>
    );
  }
  if (bookings.data.length === 0) {
    return (
      <p className="mt-6 rounded-2xl bg-white p-10 text-center text-lg shadow-lg shadow-aegean/10">
        You have no bookings to {city(filter.destination)}.
      </p>
    );
  }
  return (
    <ul className="mt-6 grid gap-5">
      {bookings.data.map((booking) => (
        <Row key={booking.code} booking={booking} />
      ))}
    </ul>
  );
}

export function BookingsPage() {
  // The filter lives in the address, so the back button returns to the same list
  const [params, setParams] = useSearchParams();
  const airports = useAirports();
  useTitle("My bookings");
  const extremes = useQuery({
    queryKey: ["bookings", "extremes"],
    queryFn: ({ signal }) => fetchExtremes(signal),
  });
  const filter: HistoryFilter = {
    destination: params.get("destination") ?? "",
    sort: params.get("sort") === "oldest" ? "oldest" : "newest",
  };
  const change = (part: Partial<HistoryFilter>) => setParams({ ...filter, ...part }, { replace: true });

  if (!extremes.data) {
    return (
      <Page title="My bookings">
        {extremes.isError ? (
          <Problem error={extremes.error} retry={() => extremes.refetch()} busy={extremes.isFetching} />
        ) : (
          <p>Loading your bookings...</p>
        )}
      </Page>
    );
  }
  const { mostExpensive, cheapest } = extremes.data;
  if (!mostExpensive || !cheapest) {
    return (
      <Page title="My bookings">
        <p className="mb-5">You have no bookings yet.</p>
        <ButtonLink to="/">Search flights</ButtonLink>
      </Page>
    );
  }
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-10 pb-16 sm:px-6 sm:pt-14">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">My bookings</h1>
      <dl className="mt-8 grid gap-5 sm:grid-cols-2">
        <Extreme label="Most expensive" icon={Gem} booking={mostExpensive} />
        <Extreme label="Cheapest" icon={PiggyBank} booking={cheapest} />
      </dl>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Choice
          label="Destination"
          value={filter.destination}
          onChange={(event) => change({ destination: event.target.value })}
        >
          <option value="">All destinations</option>
          {airports.data?.map((airport) => (
            <option key={airport.code} value={airport.code}>
              {airport.city}
            </option>
          ))}
        </Choice>
        <Choice
          label="Order"
          value={filter.sort}
          onChange={(event) => change({ sort: event.target.value === "oldest" ? "oldest" : "newest" })}
        >
          <option value="newest">Newest booking first</option>
          <option value="oldest">Oldest booking first</option>
        </Choice>
      </div>
      <section aria-label="Bookings" aria-live="polite">
        <History filter={filter} />
      </section>
    </main>
  );
}
