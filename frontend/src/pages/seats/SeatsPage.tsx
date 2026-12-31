import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useCity } from "../../airports";
import { answerWasLost, holdSeat, releaseHold } from "../../api";
import { FormMessage } from "../../components/FormMessage";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { Steps } from "../../components/Steps";
import { failureMessage } from "../../formErrors";
import { dayOf, formatDay, formatList, formatPrice, formatTimes } from "../../format";
import { t } from "../../language";
import { useEndedSeats } from "../bookings/useCheckout";
import { searchParams } from "../searchRules";
import { CabinView } from "./CabinView";
import { FlightSummary } from "./FlightSummary";
import { Fragile } from "./Fragile";
import { MySeats } from "./MySeats";
import { useLiveSeats } from "./useLiveSeats";
import { useSeats } from "./useSeats";

// It shares the library of the 3D cabin, which is already here when somebody looks from a seat
const WindowView = lazy(async () => ({ default: (await import("./cabin3d/WindowView")).WindowView }));

type Change = { seat: string; key: string } | { seat: string; holdId: string };

export function SeatsPage() {
  const { code = "" } = useParams();
  const [params] = useSearchParams();
  const back = params.get("back") ?? "";
  const queryClient = useQueryClient();
  const city = useCity();
  const live = useLiveSeats(code);
  const map = useSeats(code, live);
  // The seat whose window takes the place of the photo
  const [lookFrom, setLookFrom] = useState<string>();
  useTitle(t("Choose your seat"));

  const change = useMutation({
    mutationFn: async (wanted: Change) => {
      if ("holdId" in wanted) await releaseHold(wanted.holdId);
      else await holdSeat(code, wanted.seat, wanted.key);
    },
    // Each repetition sends the same key, so the seat is held once
    retry: (count, error) => count < 2 && answerWasLost(error),
    // Also after a failure, because the map was probably old
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["seats", code] }),
        queryClient.invalidateQueries({ queryKey: ["checkout"] }),
      ]),
  });
  const busySeat = change.isPending ? change.variables.seat : undefined;

  // Tells the passenger when a hold ended by itself
  const [ended, forgetEnded] = useEndedSeats(map.data?.myHolds, map.data?.now);

  function apply(wanted: Change) {
    // One change at a time, so the answers cannot arrive in the wrong order
    if (change.isPending) return;
    forgetEnded();
    change.mutate(wanted);
  }

  if (!map.data) {
    return (
      <Page title={t("Choose your seat")}>
        {map.isError ? (
          <Problem error={map.error} retry={() => map.refetch()} busy={map.isFetching} />
        ) : (
          <p>{t("Loading the seats...")}</p>
        )}
      </Page>
    );
  }

  const { flight, seats, myHolds } = map.data;
  const search = searchParams({
    from: flight.origin,
    to: flight.destination,
    date: dayOf(flight.departure),
    back,
  });

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 sm:px-6 lg:pb-16">
      <Link
        to={`/?${search}`}
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t("Back to flights")}
      </Link>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t("Choose your seat")}</h1>
        <Steps current="Seats" />
      </div>
      <p className="mt-2 text-lg text-deep/75">
        {t("{{from}} to {{to}}, {{day}}, {{times}}. Seats from {{price}}.", {
          from: city(flight.origin),
          to: city(flight.destination),
          day: formatDay(dayOf(flight.departure)),
          times: formatTimes(flight),
          price: formatPrice(flight.lowestPriceCents),
        })}
      </p>
      <div className="mt-6 grid gap-x-8 lg:grid-cols-[1fr_23rem]">
        <CabinView
          key={code}
          live={live}
          departure={flight.departure}
          onLook={setLookFrom}
          seats={seats}
          priceCents={flight.priceCents}
          busySeat={busySeat}
          onChoose={(seat) => {
            const mine = myHolds.find((hold) => hold.seat === seat.number);
            apply(mine ? { seat: seat.number, holdId: mine.holdId } : { seat: seat.number, key: crypto.randomUUID() });
          }}
        />
        {/* Always in sight: at the bottom of a phone, beside the plane on a wide screen */}
        <section
          aria-label={t("Your seats")}
          className="sticky bottom-0 z-20 -mx-4 rounded-t-2xl bg-white shadow-[0_-8px_24px] shadow-deep/15 sm:mx-0 lg:top-6 lg:bottom-auto lg:self-start lg:rounded-2xl lg:shadow-xl lg:shadow-aegean/15"
        >
          <div className="max-lg:hidden">
            <FlightSummary flight={flight} city={city}>
              {lookFrom && (
                <Fragile onFailure={() => setLookFrom(undefined)}>
                  <Suspense>
                    <WindowView
                      key={code}
                      seats={seats}
                      from={lookFrom}
                      departure={flight.departure}
                      onLost={() => setLookFrom(undefined)}
                      className="appear absolute inset-0"
                    />
                  </Suspense>
                </Fragile>
              )}
            </FlightSummary>
          </div>
          <div className="grid gap-3 px-4 py-4 lg:p-6">
            <div>
              <MySeats
                map={map.data}
                back={back}
                busySeat={busySeat}
                onRelease={(hold) => apply({ seat: hold.seat, holdId: hold.holdId })}
              />
            </div>
            <FormMessage>
              {change.isError
                ? `${change.variables.seat}: ${t(failureMessage(change.error))}`
                : ended.length > 0
                  ? t("The 10 minutes for {{seats}} have ended.", { seats: formatList(ended) })
                  : undefined}
            </FormMessage>
            {map.isRefetchError && (
              <p role="status" className="text-sm text-red-700">
                {t("The map may be old, because Meltemi does not answer.")}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
