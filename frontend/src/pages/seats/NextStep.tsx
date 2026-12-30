import { ArrowRight, Repeat2 } from "lucide-react";
import { Link } from "react-router";
import type { SearchResult } from "../../api";
import { ButtonLink } from "../../components/Button";
import { addDays, dayOf, formatPrice } from "../../format";
import { t } from "../../language";
import { goesBack, useCheckout } from "../bookings/useCheckout";
import { totalOf } from "../bookings/TripSummary";
import { searchParams } from "../searchRules";

type Props = {
  flight: SearchResult;
  /** the day of the return, when the passenger already chose one */
  back: string;
};

/** Where a passenger with a seat goes from here: to the flight back, or to the payment. */
export function NextStep({ flight, back }: Props) {
  const { data } = useCheckout();
  const others = data?.flights.filter((held) => held.flight.code !== flight.code) ?? [];
  const seats = others.reduce((sum, { holds }) => sum + holds.length, 0);
  // The other half of the trip may be the flight there or the flight back
  const complete = others.some((held) => {
    const [first, second] = [flight, held.flight].toSorted((a, b) => a.departure.localeCompare(b.departure));
    return goesBack(first!, { from: second!.origin, to: second!.destination, date: dayOf(second!.departure) });
  });
  const landing = dayOf(flight.arrival);
  const returnSearch = `/?${searchParams({
    from: flight.destination,
    to: flight.origin,
    date: back >= landing ? back : addDays(landing, 1),
    back: "",
  })}`;
  const wantsReturn = back !== "" && !complete;

  return (
    <div className="mt-3 grid gap-1 lg:mt-4">
      {seats > 0 && data && (
        <p className="appear mb-2 flex justify-between gap-4 rounded-xl bg-foam px-4 py-2.5 text-sm lg:text-base">
          <span>{seats === 1 ? t("With 1 seat on another flight") : t("With {{number}} seats on other flights", { number: seats })}</span>
          <span className="font-semibold tabular-nums">{formatPrice(totalOf(data))}</span>
        </p>
      )}
      <ButtonLink to={wantsReturn ? returnSearch : "/checkout"}>
        {wantsReturn ? t("Choose the return") : t("Continue to payment")}
        <ArrowRight className="size-5" aria-hidden="true" />
      </ButtonLink>
      {!complete && (
        <Link
          to={wantsReturn ? "/checkout" : returnSearch}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean"
        >
          {!wantsReturn && <Repeat2 className="size-5" aria-hidden="true" />}
          {wantsReturn ? t("Pay without a return") : t("Add a return flight")}
        </Link>
      )}
    </div>
  );
}
