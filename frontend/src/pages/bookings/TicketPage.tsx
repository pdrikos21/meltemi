import { useQuery } from "@tanstack/react-query";
import { useLocation, useParams } from "react-router";
import { useCity } from "../../airports";
import { type Booking, fetchBooking, type Hold } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { Page } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { dayOf, formatDay, formatDuration, formatPrice, timeOf } from "../../format";
import { BookingState } from "./BookingState";
import { Cancellation } from "./Cancellation";

function Stop({ airport, city, time, end }: { airport: string; city: string; time: string; end?: boolean }) {
  return (
    <div className={end ? "text-right" : ""}>
      <p className="text-4xl font-semibold tracking-tight sm:text-5xl">{airport}</p>
      <p>{city}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{timeOf(time)}</p>
    </div>
  );
}

function Ticket({ booking }: { booking: Booking }) {
  const city = useCity();
  const details = [
    ["Passenger", booking.passenger],
    ["Seat", booking.seat],
    ["Date", formatDay(dayOf(booking.departure))],
    ["Flight", booking.flightCode],
    ["Passport", `ends in ${booking.passportEnding}`],
    ["Paid", `${formatPrice(booking.priceCents)}, test card ${booking.cardLast4}`],
  ];
  return (
    <article aria-label="Ticket" className="rounded-xl border border-line">
      <div className="flex items-start justify-between gap-2 p-5 sm:gap-4 sm:p-6">
        <Stop airport={booking.origin} city={city(booking.origin)} time={booking.departure} />
        <p className="mt-3 flex-1 border-b border-field pb-1 text-center text-sm whitespace-nowrap">
          {formatDuration(booking.durationMinutes)}
        </p>
        <Stop airport={booking.destination} city={city(booking.destination)} time={booking.arrival} end />
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 px-5 pb-6 sm:px-6">
        {details.map(([name, value]) => (
          <div key={name}>
            <dt className="text-sm text-deep/75">{name}</dt>
            <dd className="font-medium wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-b-xl border-t border-dashed border-field bg-foam p-5 sm:p-6">
        <div>
          <p className="text-sm text-deep/75">Booking code</p>
          <p className="text-3xl font-semibold tracking-widest">{booking.code}</p>
        </div>
        <BookingState booking={booking} />
      </div>
    </article>
  );
}

export function TicketPage() {
  const { code = "" } = useParams();
  const next = (useLocation().state as { next?: Hold } | null)?.next;
  const booking = useQuery({
    queryKey: ["booking", code],
    queryFn: ({ signal }) => fetchBooking(code, signal),
  });

  if (!booking.data) {
    return (
      <Page title="Your ticket">
        {booking.isError ? (
          <Problem error={booking.error} retry={() => booking.refetch()} busy={booking.isFetching} />
        ) : (
          <p>Loading your ticket...</p>
        )}
      </Page>
    );
  }
  const seats = `/flights/${booking.data.flightCode}`;
  return (
    <Page title="Your ticket">
      <Notice />
      <Ticket booking={booking.data} />
      <div className="mt-6 flex flex-wrap gap-3">
        {next && <ButtonLink to={`${seats}/pay/${next.holdId}`}>{`Pay for ${next.seat}`}</ButtonLink>}
        <ButtonLink to={`${seats}/seats`} secondary>
          Choose another seat
        </ButtonLink>
        <ButtonLink to="/bookings" secondary>
          All my bookings
        </ButtonLink>
      </div>
      {booking.data.canCancel && <Cancellation booking={booking.data} />}
    </Page>
  );
}
