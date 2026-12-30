import { Clock } from "lucide-react";
import { type Checkout, type HeldFlight, timeLeft } from "../../api";
import { DestinationArt } from "../../art/DestinationArt";
import { Photo } from "../../art/Photo";
import { dayOf, formatCountdown, formatDay, formatPrice, timeOf } from "../../format";
import { t } from "../../language";
import { LAST_MINUTE, useTime } from "../../time";
import { placeOf } from "../seats/seatPlan";
import { allHolds, firstToEnd } from "./useCheckout";

type City = (code: string) => string;

export const totalOf = (checkout: Checkout) =>
  checkout.flights.reduce((sum, { flight, holds }) => sum + flight.priceCents * holds.length, 0);

/** True when a flight leaves from the airport of the flight before, but earlier than that one lands. */
const isTooEarly = (flights: HeldFlight[], index: number) => {
  const before = flights[index - 1]?.flight;
  const flight = flights[index]!.flight;
  // Both times are on the clocks of the same city, so the texts can be compared
  return before !== undefined && before.destination === flight.origin && flight.departure <= before.arrival;
};

function FlightSeats({ held, city, tooEarly }: { held: HeldFlight; city: City; tooEarly: boolean }) {
  const { flight, holds } = held;
  return (
    <li className="border-b border-line py-5 first:pt-0">
      <h3 className="text-xl font-bold tracking-tight">
        {t("{{from}} to {{to}}", { from: city(flight.origin), to: city(flight.destination) })}
      </h3>
      <p className="mt-0.5 text-deep/75">
        {formatDay(dayOf(flight.departure))},{" "}
        <span className="tabular-nums">
          {t("{{start}} to {{end}}", { start: timeOf(flight.departure), end: timeOf(flight.arrival) })}
        </span>
      </p>
      {tooEarly && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
          {t("This flight leaves before the one above has landed.")}
        </p>
      )}
      <ul className="mt-3 grid gap-1">
        {holds.map((hold) => (
          <li key={hold.holdId} className="appear flex justify-between gap-4">
            <span>
              <span className="font-semibold">{t("Seat {{seat}}", { seat: hold.seat })}</span>, {placeOf(hold.seat)}
            </span>
            <span className="tabular-nums">{formatPrice(flight.priceCents)}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** Everything that one payment covers, with the time of the seat that ends first. */
export function TripSummary({ checkout, city }: { checkout: Checkout; city: City }) {
  const time = useTime();
  const { flights } = checkout;
  const holds = allHolds(checkout);
  const next = firstToEnd(holds);
  const left = next ? timeLeft(next, checkout, time) : 0;
  const ending = left <= LAST_MINUTE;
  const clock = ending ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800";
  const total = formatPrice(totalOf(checkout));
  const first = flights[0]!.flight;
  return (
    <>
      {/* On a phone the form is long, so the time stays in sight above it */}
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-4 bg-white px-4 py-3 shadow-lg shadow-aegean/10 sm:mx-0 sm:rounded-2xl sm:px-6 lg:hidden">
        <span className="text-lg font-bold tabular-nums">{total}</span>
        <span className={`flex items-center gap-2 rounded-lg px-3 py-1.5 font-semibold tabular-nums ${clock}`}>
          <Clock className="size-4" aria-hidden="true" />
          {formatCountdown(left)}
        </span>
      </div>
      <aside
        aria-label={t("Your trip")}
        className="self-start overflow-hidden rounded-2xl bg-white shadow-lg shadow-aegean/10 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1 lg:shadow-xl lg:shadow-aegean/15"
      >
        <div className="relative h-36 max-lg:hidden">
          <Photo name={first.destination}>
            <DestinationArt airport={first.destination} />
          </Photo>
        </div>
        <div className="p-6">
          <ul>
            {flights.map((held, index) => (
              <FlightSeats key={held.flight.code} held={held} city={city} tooEarly={isTooEarly(flights, index)} />
            ))}
          </ul>
          <p className="flex items-baseline justify-between pt-5">
            {holds.length === 1 ? t("Total") : t("Total for {{number}} seats", { number: holds.length })}{" "}
            <span className="text-3xl font-bold tabular-nums">{total}</span>
          </p>
          <p className={`mt-4 flex items-center gap-3 rounded-xl px-4 py-3 max-lg:hidden ${clock}`}>
            <Clock className="size-5" aria-hidden="true" />
            <span>
              {t("Time to pay:")} <span className="text-lg font-bold tabular-nums">{formatCountdown(left)}</span>
            </span>
          </p>
        </div>
      </aside>
      <span role="status" className="sr-only">
        {ending && next && t("Less than a minute left for {{seats}}.", { seats: next.seat })}
      </span>
    </>
  );
}
