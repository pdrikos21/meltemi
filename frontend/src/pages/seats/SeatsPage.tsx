import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { useAirports } from "../../airports";
import { ApiFailure, fetchSeats, type Hold, holdSeat, releaseHold, type SeatMap, timeLeft } from "../../api";
import { FormMessage } from "../../components/FormMessage";
import { Page } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { failureMessage } from "../../formErrors";
import { dayOf, formatDay, formatPrice, timeOf } from "../../format";
import { Cabin, Legend } from "./Cabin";
import { MySeats } from "./MySeats";

const REFRESH = 5_000;

/** Asks again every five seconds, or sooner when one of my holds ends before that. */
function nextRefresh(map: SeatMap | undefined): number {
  if (!map) return REFRESH;
  const ends = map.myHolds.map((hold) => timeLeft(hold, map, Date.now()) + 100);
  return Math.max(500, Math.min(REFRESH, ...ends));
}

/** Repeats a request only when it is unknown whether the API did the work. */
const answerWasLost = (error: unknown) => error instanceof ApiFailure && (error.status === 0 || error.status >= 500);

type Change = { seat: string; key: string } | { seat: string; holdId: string };

export function SeatsPage() {
  const { code = "" } = useParams();
  const queryClient = useQueryClient();
  const airports = useAirports();
  const map = useQuery({
    queryKey: ["seats", code],
    queryFn: ({ signal }) => fetchSeats(code, signal),
    refetchInterval: (query) => nextRefresh(query.state.data),
  });

  const change = useMutation({
    mutationFn: async (wanted: Change) => {
      if ("holdId" in wanted) await releaseHold(wanted.holdId);
      else await holdSeat(code, wanted.seat, wanted.key);
    },
    // Each repetition sends the same key, so the seat is held once
    retry: (count, error) => count < 2 && answerWasLost(error),
    // Also after a failure, because the map was probably old
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["seats", code] }),
  });
  const busySeat = change.isPending ? change.variables.seat : undefined;

  // Tells the passenger when a hold ended by itself
  const [ended, setEnded] = useState<string[]>([]);
  const lastHolds = useRef<Hold[]>([]);
  useEffect(() => {
    if (!map.data) return;
    const { myHolds, now } = map.data;
    const gone = lastHolds.current.filter(
      (hold) => hold.expiresAt <= now && !myHolds.some(({ holdId }) => holdId === hold.holdId),
    );
    lastHolds.current = myHolds;
    if (gone.length > 0) setEnded(gone.map((hold) => hold.seat));
  }, [map.data]);

  function apply(wanted: Change) {
    // One change at a time, so the answers cannot arrive in the wrong order
    if (change.isPending) return;
    setEnded([]);
    change.mutate(wanted);
  }

  if (!map.data) {
    return (
      <Page title="Choose a seat">
        {map.isError ? (
          <Problem error={map.error} retry={() => map.refetch()} busy={map.isFetching} />
        ) : (
          <p>Loading the seats...</p>
        )}
      </Page>
    );
  }

  const { flight, seats, myHolds } = map.data;
  const city = (airport: string) => airports.data?.find((one) => one.code === airport)?.city ?? airport;
  const search = new URLSearchParams({
    from: flight.origin,
    to: flight.destination,
    date: dayOf(flight.departure),
  });

  return (
    <Page
      title={`${city(flight.origin)} to ${city(flight.destination)}`}
      intro={`${formatDay(dayOf(flight.departure))}, ${timeOf(flight.departure)} to ${timeOf(flight.arrival)}. ${formatPrice(flight.priceCents)} for each seat.`}
    >
      <Link
        to={`/?${search}`}
        className="-mt-3 inline-flex min-h-11 items-center font-medium text-aegean underline underline-offset-4"
      >
        Back to flights
      </Link>
      <div className="mt-2 mb-6">
        <Legend />
      </div>
      <div className="grid gap-x-10 sm:grid-cols-[19.5rem_1fr]">
        <div className="-mx-4 sm:mx-0">
          <Cabin
            seats={seats}
            busySeat={busySeat}
            onChoose={(seat) => {
              const mine = myHolds.find((hold) => hold.seat === seat.number);
              apply(
                mine
                  ? { seat: seat.number, holdId: mine.holdId }
                  : { seat: seat.number, key: crypto.randomUUID() },
              );
            }}
          />
        </div>
        {/* Always in sight: at the bottom of a phone, beside the cabin on a wide screen */}
        <section
          aria-label="Your seats"
          className="sticky bottom-0 -mx-6 -mb-6 grid content-start gap-3 rounded-b-xl border-t border-line bg-foam px-4 py-3 sm:top-6 sm:bottom-auto sm:m-0 sm:p-5 sm:self-start sm:rounded-xl sm:border"
        >
          <div>
            <MySeats
              map={map.data}
              busySeat={busySeat}
              onRelease={(hold) => apply({ seat: hold.seat, holdId: hold.holdId })}
            />
          </div>
          <FormMessage>
            {change.isError
              ? `${change.variables.seat}: ${failureMessage(change.error)}`
              : ended.length > 0
                ? `The 10 minutes for ${ended.join(" and ")} have ended.`
                : undefined}
          </FormMessage>
          {map.isRefetchError && (
            <p role="status" className="text-sm text-red-700">
              The map may be old, because Meltemi does not answer.
            </p>
          )}
        </section>
      </div>
    </Page>
  );
}
