import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Clock } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useCity } from "../../airports";
import { answerWasLost, confirmBooking, type Hold, payForHold, type SeatMap, timeLeft } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { failureMessage } from "../../formErrors";
import { dayOf, formatCountdown, formatDay, formatPrice, timeOf } from "../../format";
import { t } from "../../language";
import { LAST_MINUTE, useTime } from "../../time";
import { FlightSummary } from "../seats/FlightSummary";
import { placeOf } from "../seats/seatPlan";
import { useSeats } from "../seats/useSeats";
import { PaymentForm, type PaymentInput } from "./PaymentForm";

/** The seat, its price and its time: a bar at the top of a phone, or a card beside the form. */
function Summary({ hold, map, city }: { hold: Hold; map: SeatMap; city: (code: string) => string }) {
  const left = timeLeft(hold, map, useTime());
  const ending = left <= LAST_MINUTE;
  const price = formatPrice(map.flight.priceCents);
  const clock = ending ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800";
  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-4 bg-white px-4 py-3 shadow-lg shadow-aegean/10 sm:mx-0 sm:rounded-2xl sm:px-6 lg:hidden">
        <span className="text-lg font-bold">{t("Seat {{seat}}", { seat: hold.seat })}</span>
        <span className="tabular-nums">{price}</span>
        <span className={`rounded-lg px-3 py-1.5 font-semibold tabular-nums ${clock}`}>{formatCountdown(left)}</span>
      </div>
      <aside
        aria-label={t("Your flight")}
        className="self-start rounded-2xl bg-white shadow-xl shadow-aegean/15 max-lg:hidden lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1"
      >
        <FlightSummary flight={map.flight} city={city} />
        <div className="grid gap-4 p-6">
          <p className="text-lg">
            <span className="font-bold">{t("Seat {{seat}}", { seat: hold.seat })}</span>, {placeOf(hold.seat)}
          </p>
          <p className={`flex items-center gap-3 rounded-xl px-4 py-3 ${clock}`}>
            <Clock className="size-5" aria-hidden="true" />
            <span>
              {t("Seat held for")} <span className="text-lg font-bold tabular-nums">{formatCountdown(left)}</span>
            </span>
          </p>
          <p className="flex items-baseline justify-between border-t border-line pt-4">
            {t("Total")} <span className="text-3xl font-bold tabular-nums">{price}</span>
          </p>
        </div>
      </aside>
      <span role="status" className="sr-only">
        {ending && t("Less than a minute left for this seat.")}
      </span>
    </>
  );
}

export function PaymentPage({ passengerName }: { passengerName: string }) {
  const { code = "", holdId = "" } = useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const city = useCity();
  const map = useSeats(code);
  useTitle(t("Pay for your seat"));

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
        state: { fresh: true, next },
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
      <Page title={t("Pay for your seat")}>
        {map.isError ? (
          <Problem error={map.error} retry={() => map.refetch()} busy={map.isFetching} />
        ) : (
          <p>{t("Loading your seat...")}</p>
        )}
      </Page>
    );
  }
  const { flight } = map.data;
  if (!hold) {
    return (
      <Page title={t("This seat is not held for you")}>
        <p role="alert" className="mb-5">
          {booking.isError
            ? t(failureMessage(booking.error))
            : t("A seat stays yours for 10 minutes. If you did not get a ticket, nothing was charged.")}
        </p>
        <ButtonLink to={`/flights/${code}/seats`}>{t("Choose a seat")}</ButtonLink>
      </Page>
    );
  }
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6">
      <Link
        to={`/flights/${code}/seats`}
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t("Back to the seats")}
      </Link>
      <h1 className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{t("Pay for your seat")}</h1>
      <p className="mt-2 text-lg text-deep/75 lg:hidden">
        {t("{{from}} to {{to}}, {{day}}, {{start}}.", {
          from: city(flight.origin),
          to: city(flight.destination),
          day: formatDay(dayOf(flight.departure)),
          start: timeOf(flight.departure),
        })}
      </p>
      <div className="mt-6 grid gap-x-8 gap-y-5 lg:grid-cols-[1fr_23rem]">
        <Summary hold={hold} map={map.data} city={city} />
        <PaymentForm
          passengerName={passengerName}
          priceCents={flight.priceCents}
          busy={booking.isPending || booking.isSuccess}
          onPay={(input, onError) => booking.mutate(input, { onError })}
        />
      </div>
    </main>
  );
}
