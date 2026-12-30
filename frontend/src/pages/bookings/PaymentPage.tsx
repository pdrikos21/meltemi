import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useCity } from "../../airports";
import { answerWasLost, confirmBooking, type Hold, payForHold, type SeatMap, timeLeft } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Page } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { failureMessage } from "../../formErrors";
import { dayOf, formatCountdown, formatDay, formatPrice, timeOf } from "../../format";
import { LAST_MINUTE, useTime } from "../../time";
import { useSeats } from "../seats/useSeats";
import { PaymentForm, type PaymentInput } from "./PaymentForm";

/** Stays at the top while the person fills in the form. */
function Summary({ hold, map }: { hold: Hold; map: SeatMap }) {
  const left = timeLeft(hold, map, useTime());
  const ending = left <= LAST_MINUTE;
  return (
    <div className="sticky top-0 z-10 -mx-6 -mt-6 mb-6 flex items-center justify-between gap-4 rounded-t-xl border-b border-line bg-foam px-6 py-3">
      <span className="font-semibold">Seat {hold.seat}</span>
      <span>{formatPrice(map.flight.priceCents)}</span>
      <span className={`tabular-nums ${ending ? "font-semibold text-red-700" : ""}`}>
        {formatCountdown(left)} left
      </span>
      <span role="status" className="sr-only">
        {ending && "Less than a minute left for this seat."}
      </span>
    </div>
  );
}

export function PaymentPage({ passengerName }: { passengerName: string }) {
  const { code = "", holdId = "" } = useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const city = useCity();
  const map = useSeats(code);

  // Remembers what was already paid, so a second press continues where the first one stopped
  const attempt = useRef<{ input: string; paymentId: string; key: string }>(null);
  const booking = useMutation({
    mutationFn: async (input: PaymentInput) => {
      const same = JSON.stringify(input);
      if (attempt.current?.input !== same) {
        const paymentId = await payForHold(holdId, input.cardNumber);
        attempt.current = { input: same, paymentId, key: crypto.randomUUID() };
      }
      const { paymentId, key } = attempt.current;
      return confirmBooking({ holdId, paymentId, passenger: input.passenger }, key);
    },
    retry: (count, error) => count < 2 && answerWasLost(error),
    onSuccess: async (ticket) => {
      const next = map.data?.myHolds.find((other) => other.holdId !== holdId);
      queryClient.setQueryData(["booking", ticket.code], ticket);
      await navigate(`/bookings/${ticket.code}`, {
        replace: true,
        state: { notice: `Seat ${ticket.seat} is yours. Have a good flight!`, next },
      });
    },
    onError: (error) => {
      // An unclear answer keeps the payment and the key, a clear refusal needs new ones
      if (!answerWasLost(error)) attempt.current = null;
    },
    onSettled: () => {
      queryClient.removeQueries({ queryKey: ["bookings"] });
      return queryClient.invalidateQueries({ queryKey: ["seats", code] });
    },
  });

  // The hold leaves the map as soon as it is booked, but the form must wait for the answer
  const held = map.data?.myHolds.find((one) => one.holdId === holdId);
  const [lastHeld, setLastHeld] = useState<Hold>();
  if (held && held !== lastHeld) setLastHeld(held);
  const waiting = booking.isPending || booking.isSuccess || answerWasLost(booking.error);
  const hold = held ?? (waiting ? lastHeld : undefined);

  if (!map.data) {
    return (
      <Page title="Pay for your seat">
        {map.isError ? (
          <Problem error={map.error} retry={() => map.refetch()} busy={map.isFetching} />
        ) : (
          <p>Loading your seat...</p>
        )}
      </Page>
    );
  }
  const { flight } = map.data;
  if (!hold) {
    return (
      <Page title="This seat is not held for you">
        <p role="alert" className="mb-5">
          {booking.isError
            ? failureMessage(booking.error)
            : "A seat stays yours for 10 minutes. If you did not get a ticket, nothing was charged."}
        </p>
        <ButtonLink to={`/flights/${code}/seats`}>Choose a seat</ButtonLink>
      </Page>
    );
  }
  return (
    <Page
      title="Pay for your seat"
      intro={`${city(flight.origin)} to ${city(flight.destination)}, ${formatDay(dayOf(flight.departure))}, ${timeOf(flight.departure)}.`}
    >
      <Summary hold={hold} map={map.data} />
      <PaymentForm
        passengerName={passengerName}
        priceCents={flight.priceCents}
        busy={booking.isPending || booking.isSuccess}
        onPay={(input, onError) => booking.mutate(input, { onError })}
      />
    </Page>
  );
}
