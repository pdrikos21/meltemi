import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Download, Printer } from "lucide-react";
import { Link, useLocation, useParams } from "react-router";
import { useCity } from "../../airports";
import { type Booking, fetchBooking, type Hold } from "../../api";
import { Button, ButtonLink } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { t } from "../../language";
import { BoardingPass } from "./BoardingPass";
import { Cancellation } from "./Cancellation";

/** A tick that draws itself, for the moment after the payment. */
function Success({ text }: { text: string }) {
  return (
    <p role="status" className="appear mb-6 flex items-center gap-4 text-xl font-semibold text-emerald-900 print:hidden">
      <svg viewBox="0 0 48 48" className="size-14 shrink-0" fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="22" fill="#d1fae5" />
        <path
          d="M14 25l7 7 14-15"
          pathLength={1}
          strokeDasharray="1"
          stroke="#047857"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="draw-tick"
        />
      </svg>
      {text}
    </p>
  );
}

/** Two ways to take the ticket along. */
function TakeAlong({ booking }: { booking: Booking }) {
  const city = useCity();
  const download = useMutation({
    // The code that writes PDF files is large, so it arrives with the first click
    mutationFn: async () => (await import("./ticketPdf")).downloadTicket(booking, city),
  });
  return (
    <>
      <Button onClick={() => download.mutate()} disabled={download.isPending}>
        <Download className="size-5" aria-hidden="true" />
        {download.isPending ? t("Preparing...") : t("Download PDF")}
      </Button>
      <Button secondary onClick={() => window.print()}>
        <Printer className="size-5" aria-hidden="true" />
        {t("Print")}
      </Button>
      {download.isError && (
        <div className="basis-full">
          <FormMessage>{t("The PDF could not be made. Try again, or print the page.")}</FormMessage>
        </div>
      )}
    </>
  );
}

export function TicketPage() {
  const { code = "" } = useParams();
  // Fresh from the payment, or opened later
  const { fresh = false, next } = (useLocation().state ?? {}) as { fresh?: boolean; next?: Hold };
  const city = useCity();
  const booking = useQuery({
    queryKey: ["booking", code],
    queryFn: ({ signal }) => fetchBooking(code, signal),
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
  const flight = `/flights/${booking.data.flightCode}`;
  const confirmed = booking.data.status === "CONFIRMED";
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
      <div className={fresh && confirmed ? "print-out" : "appear"}>
        <BoardingPass booking={booking.data} city={city} />
      </div>
      <div className="mt-8 flex flex-wrap gap-3 print:hidden">
        {next && (
          <ButtonLink to={`${flight}/pay/${next.holdId}`}>
            {t("Pay for {{seat}}", { seat: next.seat })}
            <ArrowRight className="size-5" aria-hidden="true" />
          </ButtonLink>
        )}
        {confirmed && <TakeAlong booking={booking.data} />}
        <ButtonLink to={`${flight}/seats`} secondary>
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
