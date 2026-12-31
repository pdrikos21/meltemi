import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { type SubmitEvent, useId, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useCity } from "../../airports";
import { answerWasLost, board, type ExpectedPassenger, type FlightCourse, fetchPassengers } from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { failureMessage } from "../../formErrors";
import { formatDuration, timeOf } from "../../format";
import { t } from "../../language";
import { useRefresh, useWorldTime } from "../../world";
import { StagePill } from "../live/StagePill";
import { useCourse } from "../live/useCourse";
import { Scanner } from "./Scanner";
import { ScanResult } from "./ScanResult";
import { ticketOf } from "./ticketOf";

const CARD = "rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10 sm:p-6";

/** What the people at the gate wait for. It draws itself every second. */
function Countdown({ starts }: { starts: FlightCourse["starts"] }) {
  const time = useWorldTime();
  const minutes = (moment: string) => Math.ceil((Date.parse(moment) - time) / 60_000);
  const [opens, closes] = [minutes(starts.BOARDING), minutes(starts.GATE_CLOSED)];
  if (opens > 0) return <>{t("The boarding starts in {{time}}", { time: formatDuration(opens) })}</>;
  return closes > 0 ? <>{t("The gate closes in {{time}}", { time: formatDuration(closes) })}</> : null;
}

/** The camera, a field for the code, and the answer to the last ticket. */
function Desk({ flight }: { flight: string }) {
  const id = useId();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [text, setText] = useState(params.get("ticket") ?? "");
  const scan = useMutation({
    mutationFn: ({ ticket, scanId }: { ticket: string; scanId: string }) => board(flight, ticket, scanId),
    retry: (count, error) => count < 2 && answerWasLost(error),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["passengers", flight] }),
  });
  const read = (code: string) => {
    if (!code.trim() || scan.isPending) return false;
    scan.mutate({ ticket: ticketOf(code), scanId: crypto.randomUUID() });
    return true;
  };

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (read(text)) setText("");
  }

  return (
    <div className="grid content-start gap-5">
      <div role="status">
        {scan.data ? (
          // A new answer appears again, also when it says the same
          <ScanResult key={scan.variables?.scanId} answer={scan.data} />
        ) : (
          !scan.isError && <p className={CARD}>{t("Hold a ticket in front of the camera, or type its booking code.")}</p>
        )}
      </div>
      {/* A lost answer keeps the ticket, so the same scan can be asked again */}
      {scan.isError && (
        <div className={`${CARD} grid gap-3`}>
          <FormMessage>{failureMessage(scan.error)}</FormMessage>
          {answerWasLost(scan.error) && (
            <div>
              <Button onClick={() => scan.variables && scan.mutate(scan.variables)}>{t("Try again")}</Button>
            </div>
          )}
        </div>
      )}
      <div className={`${CARD} grid gap-5`}>
        <Scanner onRead={read} />
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3 border-t border-line pt-5">
          <label htmlFor={id} className="grid min-w-40 flex-1 gap-1 font-medium">
            {t("Booking code")}
            <input
              id={id}
              value={text}
              onChange={(event) => setText(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="h-12 w-full rounded-xl border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean"
            />
          </label>
          <Button type="submit" disabled={scan.isPending || !text.trim()}>
            {t("Check ticket")}
          </Button>
        </form>
      </div>
    </div>
  );
}

const stateOf = ({ checkedIn, boarded }: ExpectedPassenger) =>
  boarded
    ? { text: t("On board"), style: "bg-emerald-100 text-emerald-900" }
    : checkedIn
      ? { text: t("Checked in"), style: "bg-foam text-deep" }
      : { text: t("No check-in"), style: "bg-amber-50 text-amber-900" };

function Passengers({ flight }: { flight: string }) {
  const passengers = useQuery({
    queryKey: ["passengers", flight],
    queryFn: ({ signal }) => fetchPassengers(flight, signal),
    refetchInterval: useRefresh(),
  });
  if (!passengers.data) {
    return (
      <div className={CARD}>
        {passengers.isError ? (
          <Problem error={passengers.error} retry={() => passengers.refetch()} busy={passengers.isFetching} />
        ) : (
          <p>{t("Loading the passengers...")}</p>
        )}
      </div>
    );
  }
  const all = passengers.data;
  const inside = all.filter((one) => one.boarded).length;
  return (
    <section aria-labelledby="passengers" className={CARD}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="passengers" className="text-2xl font-bold tracking-tight">
          {t("Passengers")}
        </h2>
        <p className="font-semibold tabular-nums">
          {t("{{inside}} of {{all}} on board", { inside, all: all.length })}
        </p>
      </div>
      <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-emerald-600 transition-[width] duration-500"
          style={{ width: `${all.length > 0 ? (inside / all.length) * 100 : 0}%` }}
        />
      </div>
      {all.length === 0 && <p className="mt-4 text-deep/75">{t("Nobody has bought a seat on this flight.")}</p>}
      <ul className="mt-4 divide-y divide-line">
        {all.map((one) => {
          const { text, style } = stateOf(one);
          return (
            <li key={one.seat} className="flex items-center gap-4 py-3">
              <span className="w-10 font-bold tabular-nums">{one.seat}</span>
              <span className="flex-1 wrap-anywhere">{one.passenger}</span>
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${style}`}>{text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The gate of one flight, where every ticket passes once. */
export function GatePage() {
  const { code = "" } = useParams();
  const city = useCity();
  const course = useCourse(code);
  useTitle(t("Gate of {{flight}}", { flight: code }));
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-16 sm:px-6">
      <Link
        to="/admin/control"
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t("Control room")}
      </Link>
      {course.data ? (
        <>
          <div className="mt-1 flex flex-wrap items-center gap-x-6 gap-y-3">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              {t("Gate")} {course.data.flight.gate ?? "-"}
            </h1>
            <p className="text-lg">
              <span className="font-semibold">{city(course.data.flight.destination)}</span>, {code},{" "}
              <span className="tabular-nums">{timeOf(course.data.flight.expectedDeparture)}</span>
            </p>
            <StagePill stage={course.data.flight.stage} />
            <p className="font-semibold tabular-nums">
              <Countdown starts={course.data.starts} />
            </p>
          </div>
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
            <Desk key={code} flight={code} />
            <Passengers flight={code} />
          </div>
        </>
      ) : (
        <div className={`mt-6 ${CARD}`}>
          {course.isError ? (
            <Problem error={course.error} retry={() => course.refetch()} busy={course.isFetching} />
          ) : (
            <p>{t("Loading the flights...")}</p>
          )}
        </div>
      )}
    </main>
  );
}
