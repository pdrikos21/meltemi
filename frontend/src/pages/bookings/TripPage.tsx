import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useLocation, useParams } from "react-router";
import { useCity } from "../../airports";
import { fetchTrip } from "../../api";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { t } from "../../language";
import { useRefresh } from "../../world";
import { BoardingPass } from "./BoardingPass";
import { CheckIn } from "./CheckIn";
import { Success } from "./Success";
import { TakeAlong } from "./TakeAlong";

/** All the tickets of one payment, in the order in which people fly. */
export function TripPage() {
  const { code = "" } = useParams();
  // Fresh from the payment, or opened later
  const { fresh = false } = (useLocation().state ?? {}) as { fresh?: boolean };
  const city = useCity();
  const trip = useQuery({
    queryKey: ["trip", code],
    queryFn: ({ signal }) => fetchTrip(code, signal),
    // The check-in opens and the gate closes by time alone
    refetchInterval: useRefresh(),
  });
  useTitle(t("Your trip"));

  if (!trip.data) {
    return (
      <Page title={t("Your trip")}>
        {trip.isError ? (
          <Problem error={trip.error} retry={() => trip.refetch()} busy={trip.isFetching} />
        ) : (
          <p>{t("Loading your tickets...")}</p>
        )}
      </Page>
    );
  }
  const confirmed = trip.data.filter((ticket) => ticket.status === "CONFIRMED");
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-16 sm:px-6 print:p-0">
      <Link
        to="/bookings"
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean print:hidden"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t("All my bookings")}
      </Link>
      <h1 className="mt-1 mb-6 text-4xl font-bold tracking-tight sm:text-5xl print:hidden">{t("Your trip")}</h1>
      {fresh && confirmed.length > 0 && (
        <Success text={t("Your {{number}} tickets are ready. Have a good flight!", { number: confirmed.length })} />
      )}
      <CheckIn tickets={trip.data} />
      {confirmed.length > 0 && (
        <div className="mb-8 flex flex-wrap gap-3 print:hidden">
          <TakeAlong tickets={confirmed} />
        </div>
      )}
      <ul className="grid gap-10 print:block">
        {trip.data.map((ticket) => (
          <li
            key={ticket.code}
            className={`break-inside-avoid print:mb-10 ${fresh ? "print-out" : "appear"} ${ticket.status === "CONFIRMED" ? "" : "print:hidden"}`}
          >
            <BoardingPass booking={ticket} city={city} />
            <Link
              to={`/bookings/${ticket.code}`}
              className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean print:hidden"
            >
              {t("Open ticket {{code}}", { code: ticket.code })}
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
