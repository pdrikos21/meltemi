import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useLocation, useParams } from "react-router";
import { useCity } from "../../airports";
import { fetchBooking } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { t } from "../../language";
import { useRefresh } from "../../world";
import { FlightNow } from "../live/FlightNow";
import { BoardingPass } from "./BoardingPass";
import { Cancellation } from "./Cancellation";
import { CheckIn } from "./CheckIn";
import { Success } from "./Success";
import { TakeAlong } from "./TakeAlong";

export function TicketPage() {
  const { code = "" } = useParams();
  // Fresh from the payment, or opened later
  const { fresh = false } = (useLocation().state ?? {}) as { fresh?: boolean };
  const city = useCity();
  const booking = useQuery({
    queryKey: ["booking", code],
    queryFn: ({ signal }) => fetchBooking(code, signal),
    // The check-in opens and the gate closes by time alone
    refetchInterval: useRefresh(),
  });
  useTitle(t("Your boarding pass"));

  if (!booking.data) {
    return (
      <Page title={t("Your boarding pass")}>
        {booking.isError ? (
          <Problem error={booking.error} retry={() => booking.refetch()} busy={booking.isFetching} />
        ) : (
          <p>{t("Loading your ticket...")}</p>
        )}
      </Page>
    );
  }
  const { flightCode, tripCode, tripSize, status } = booking.data;
  const confirmed = status === "CONFIRMED";
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-16 sm:px-6 print:p-0">
      <Link
        to="/bookings"
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean print:hidden"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t("All my bookings")}
      </Link>
      <h1 className="mt-1 mb-6 text-4xl font-bold tracking-tight sm:text-5xl print:hidden">{t("Your boarding pass")}</h1>
      {fresh && confirmed && (
        <Success text={t("Seat {{seat}} is yours. Have a good flight!", { seat: booking.data.seat })} />
      )}
      {confirmed && <FlightNow code={flightCode} />}
      <CheckIn tickets={[booking.data]} />
      <div className={fresh && confirmed ? "print-out" : "appear"}>
        <BoardingPass booking={booking.data} city={city} />
      </div>
      <div className="mt-8 flex flex-wrap gap-3 print:hidden">
        {confirmed && <TakeAlong tickets={[booking.data]} />}
        {tripSize > 1 && (
          <ButtonLink to={`/trips/${tripCode}`} secondary>
            {t("All {{number}} tickets of this trip", { number: tripSize })}
            <ArrowRight className="size-5" aria-hidden="true" />
          </ButtonLink>
        )}
        <ButtonLink to={`/flights/${flightCode}/seats`} secondary>
          {t("Choose another seat")}
        </ButtonLink>
      </div>
      {booking.data.canCancel && (
        <div className="print:hidden">
          <Cancellation booking={booking.data} />
        </div>
      )}
    </main>
  );
}
