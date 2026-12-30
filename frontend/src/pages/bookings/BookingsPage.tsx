import { useQuery } from "@tanstack/react-query";
import { type ComponentProps, useId } from "react";
import { Link, useSearchParams } from "react-router";
import { useAirports, useCity } from "../../airports";
import { type Booking, fetchBookings, fetchExtremes, type HistoryFilter } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Page } from "../../components/Page";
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
        className="mt-1.5 block h-11 w-full rounded-lg border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean"
      />
    </div>
  );
}

/** One end of the history by price. */
function Extreme({ label, booking }: { label: string; booking: Booking }) {
  const city = useCity();
  return (
    <div className="rounded-xl bg-foam p-4">
      <dt className="text-sm text-deep/75">{label}</dt>
      <dd>
        <span className="block text-2xl font-semibold tabular-nums">{formatPrice(booking.priceCents)}</span>
        <Link
          to={`/bookings/${booking.code}`}
          className="inline-flex min-h-11 items-center font-medium text-aegean underline underline-offset-4"
        >
          {city(booking.origin)} to {city(booking.destination)}, {booking.seat}
        </Link>
        {booking.status === "CANCELLED" && <BookingState booking={booking} />}
      </dd>
    </div>
  );
}

function Row({ booking }: { booking: Booking }) {
  const city = useCity();
  const route = `${city(booking.origin)} to ${city(booking.destination)}`;
  return (
    <li className="grid gap-1 py-5">
      <div className="flex items-baseline justify-between gap-x-4">
        <h3 className="text-lg font-semibold">{route}</h3>
        <p className="text-lg font-semibold tabular-nums">{formatPrice(booking.priceCents)}</p>
      </div>
      <p>
        {formatDay(dayOf(booking.departure))}, {timeOf(booking.departure)}, seat {booking.seat}
      </p>
      <BookingState booking={booking} />
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <Link
          to={`/bookings/${booking.code}`}
          className="inline-flex min-h-11 items-center font-medium text-aegean underline underline-offset-4"
        >
          Ticket {booking.code}
        </Link>
        <p className="text-sm text-deep/75">Booked on {formatMoment(booking.bookedAt)}</p>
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
  if (bookings.data.length === 0) return <p className="mt-6">You have no bookings to {city(filter.destination)}.</p>;
  return (
    <ul className="mt-2 divide-y divide-line">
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
    <Page title="My bookings">
      <dl className="grid gap-4 sm:grid-cols-2">
        <Extreme label="Most expensive" booking={mostExpensive} />
        <Extreme label="Cheapest" booking={cheapest} />
      </dl>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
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
    </Page>
  );
}
