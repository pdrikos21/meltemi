import { ArrowLeft, Check, Plane } from "lucide-react";
import { Link, useParams } from "react-router";
import { useAirports } from "../../airports";
import { type Airport, type FlightCourse, STAGES } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { dayOf, formatDay, formatDuration, landingDay, localTime, shortDay, timeOf } from "../../format";
import { t, words } from "../../language";
import { useWorldTime } from "../../world";
import { flyingAt, isInTheAir } from "./flying";
import { StagePill } from "./StagePill";
import { Telemetry } from "./Telemetry";
import { useCourse } from "./useCourse";

type Known = { course: FlightCourse; from: Airport; to: Airport };

type EndProps = { airport: Airport; title: string; planned: string; expected: string; note?: string; right?: boolean };

function End({ airport, title, planned, expected, note, right = false }: EndProps) {
  const late = planned !== expected;
  return (
    <div className={right ? "text-right" : ""}>
      <p className="text-4xl font-bold tracking-tight sm:text-6xl">{airport.code}</p>
      <p className="text-deep/75">{airport.city}</p>
      <p className="mt-3 text-sm text-deep/75">{title}</p>
      <p className="tabular-nums">
        {late && <span className="mr-2 text-deep/60 line-through">{timeOf(planned)}</span>}
        <span className={`text-2xl font-bold ${late ? "text-amber-800" : ""}`}>{timeOf(expected)}</span>
      </p>
      {note && <p className="text-sm font-semibold">{note}</p>}
    </div>
  );
}

/** The line between the two cities. It draws itself every second. */
function Way({ course, from, to }: Known) {
  const time = useWorldTime();
  const part = flyingAt(course.starts, from, to, time).part * 100;
  return (
    <div aria-hidden="true" className="relative h-1.5 rounded-full bg-line">
      <div className="h-full rounded-full bg-aegean" style={{ width: `${part}%` }} />
      <Plane
        className="absolute top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 rotate-45 fill-aegean text-aegean"
        style={{ left: `${part}%` }}
      />
    </div>
  );
}

/** How long until the next thing that a passenger waits for, or nothing after the landing. */
function Countdown({ course }: { course: FlightCourse }) {
  const time = useWorldTime();
  const minutes = (stage: "PUSHBACK" | "LANDED") => Math.ceil((Date.parse(course.starts[stage]) - time) / 60_000);
  const [leaves, lands] = [minutes("PUSHBACK"), minutes("LANDED")];
  if (leaves > 0) return <>{t("Leaves in {{time}}", { time: longDuration(leaves) })}</>;
  return lands > 0 ? <>{t("Lands in {{time}}", { time: longDuration(lands) })}</> : null;
}

const longDuration = (minutes: number) =>
  minutes >= 48 * 60 ? t("{{number}} days", { number: Math.floor(minutes / 1440) }) : formatDuration(minutes);

/** What a passenger notices, whether it has happened or not. The stages between them last only some minutes. */
const STEPS = [
  { stage: "CHECK_IN_OPEN", text: words("Check-in opens") },
  { stage: "BOARDING", text: words("Boarding") },
  { stage: "GATE_CLOSED", text: words("Gate closes") },
  { stage: "PUSHBACK", text: words("Departure") },
  { stage: "TAKEOFF", text: words("Take-off") },
  { stage: "LANDED", text: words("Landing") },
  { stage: "ARRIVED", text: words("Arrival") },
] as const;

function Steps({ course, from, to }: Known) {
  const { flight, starts } = course;
  const now = STAGES.indexOf(flight.stage);
  // The last step that has begun
  const current = STEPS.findLastIndex(({ stage }) => STAGES.indexOf(stage) <= now);
  return (
    <ol className="grid gap-5">
      {STEPS.map(({ stage, text }, index) => {
        const done = index <= current;
        const zone = STAGES.indexOf(stage) >= STAGES.indexOf("LANDED") ? to.timeZone : from.timeZone;
        const at = localTime(Date.parse(starts[stage]), zone);
        const { weekday, date } = shortDay(dayOf(at));
        return (
          <li key={stage} aria-current={index === current ? "step" : undefined} className="flex items-center gap-4">
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-aegean bg-aegean text-white" : "border-field bg-white"}`}
            >
              {done && <Check className="size-4" aria-hidden="true" />}
            </span>
            <span className={`flex-1 ${index === current ? "font-bold" : done ? "" : "text-deep/75"}`}>
              {t(text)}
            </span>
            <span className="text-right tabular-nums">
              {dayOf(at) !== dayOf(flight.departure) && (
                <span className="text-sm text-deep/75">
                  {weekday} {date},{" "}
                </span>
              )}
              <span className="font-semibold">{timeOf(at)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Status({ course, from, to }: Known) {
  const { flight } = course;
  const flies = isInTheAir(flight.stage);
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-16 sm:px-6">
      <Link
        to="/live"
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t("All live flights")}
      </Link>
      <h1 className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">
        {t("{{from}} to {{to}}", { from: from.city, to: to.city })}
      </h1>
      <p className="mt-2 text-lg text-deep/75 tabular-nums">
        {flight.code}, {formatDay(dayOf(flight.departure))}
      </p>

      <section aria-label={t("Flight status")} className="appear mt-6 rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10 sm:p-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StagePill stage={flight.stage} />
          <p className="text-xl font-bold tabular-nums">
            <Countdown course={course} />
          </p>
          <p className="ml-auto">
            {t("Gate")} <span className="text-2xl font-bold">{flight.gate ?? "-"}</span>
          </p>
        </div>
        {flight.delayMinutes > 0 && (
          <p className="mt-3 font-semibold text-amber-800">
            {t("{{minutes}} minutes late", { minutes: flight.delayMinutes })}
          </p>
        )}
        <div className="mt-8 mb-6 px-4">
          <Way course={course} from={from} to={to} />
        </div>
        <div className="grid grid-cols-2 gap-6">
          <End airport={from} title={t("Departure")} planned={flight.departure} expected={flight.expectedDeparture} />
          <End
            airport={to}
            title={t("Arrival")}
            planned={flight.arrival}
            expected={flight.expectedArrival}
            note={landingDay(flight.expectedDeparture, flight.expectedArrival)}
            right
          />
        </div>
      </section>

      <div className="mt-6 grid items-start gap-6 md:grid-cols-2">
        <section aria-labelledby="steps" className="rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10 sm:p-8">
          <h2 id="steps" className="mb-5 text-2xl font-bold tracking-tight">
            {t("Step by step")}
          </h2>
          <Steps course={course} from={from} to={to} />
        </section>
        <section aria-labelledby="air" className="rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10 sm:p-8">
          <h2 id="air" className="mb-5 text-2xl font-bold tracking-tight">
            {t("In the air")}
          </h2>
          {flies ? (
            <>
              <Telemetry course={course} from={from} to={to} />
              <div className="mt-6">
                <ButtonLink to={`/live?flight=${flight.code}`} secondary>
                  {t("See it on the map")}
                </ButtonLink>
              </div>
            </>
          ) : (
            <p className="text-deep/75">
              {STAGES.indexOf(flight.stage) < STAGES.indexOf("TAKEOFF")
                ? t("The altitude and the speed appear here after the take-off.")
                : t("This flight has landed.")}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

export function FlightPage() {
  const { code = "" } = useParams();
  const airports = useAirports();
  const course = useCourse(code);
  useTitle(t("Flight status"));
  const find = (airport?: string) => airports.data?.find((one) => one.code === airport);
  const [from, to] = [find(course.data?.flight.origin), find(course.data?.flight.destination)];
  if (course.data && from && to) return <Status course={course.data} from={from} to={to} />;
  const broken = [course, airports].find((query) => query.isError);
  return (
    <Page title={t("Flight status")}>
      {broken ? (
        <Problem error={broken.error} retry={() => broken.refetch()} busy={broken.isFetching} />
      ) : (
        <p>{t("Loading the flights...")}</p>
      )}
    </Page>
  );
}
