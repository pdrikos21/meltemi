import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CircleX, Play } from "lucide-react";
import {
  ApiFailure,
  fetchSimulation,
  type Scenario,
  type Simulation,
  startSimulation,
} from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { DEMO } from "../../demoMode";
import { failureMessage } from "../../formErrors";
import { formatNumber, formatPrice } from "../../format";
import { t } from "../../language";
import { CabinPicture, ColourKey } from "./CabinPicture";
import { COUNTS, RULES, SCENARIOS, textOf } from "./texts";

const KEY = ["simulation"];
const WHILE_IT_RUNS_MS = 250;
/** Somebody else may start one */
const OTHERWISE_MS = 5_000;
const CARD = "rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10 sm:p-6";

const isRunning = (run: Simulation | null | undefined) => run?.state === "PREPARING" || run?.state === "RUNNING";

const seconds = (ms: number) => formatNumber(Math.round(ms / 100) / 10);

function ScenarioCard({ scenario, busy, onStart }: { scenario: Scenario; busy: boolean; onStart: () => void }) {
  const { title, text, icon: Icon } = SCENARIOS[scenario];
  return (
    <li className={`${CARD} flex flex-col gap-4`}>
      <div className="flex items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-foam text-aegean">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <h3 className="text-xl font-bold tracking-tight">{t(title)}</h3>
      </div>
      <p className="flex-1 text-deep/75">{t(text)}</p>
      <Button onClick={onStart} disabled={busy} aria-label={t("Launch: {{scenario}}", { scenario: t(title) })}>
        <Play className="size-5" aria-hidden="true" />
        {t("Launch")}
      </Button>
    </li>
  );
}

function Verdict({ run }: { run: Simulation }) {
  if (run.state === "FAILED") {
    return <p className={`${CARD} text-lg font-semibold text-red-700`}>{t("The simulation stopped before its end.")}</p>;
  }
  if (run.checks.length === 0) return null;
  const kept = run.checks.every((check) => check.ok);
  return (
    <section aria-label={t("Result")} className={`appear ${CARD}`}>
      <p className={`flex items-center gap-3 text-2xl font-bold ${kept ? "text-emerald-800" : "text-red-700"}`}>
        {kept ? (
          <CircleCheck className="size-8 shrink-0" aria-hidden="true" />
        ) : (
          <CircleX className="size-8 shrink-0" aria-hidden="true" />
        )}
        {kept ? t("Meltemi kept every promise") : t("Meltemi broke a promise")}
      </p>
      <p className="mt-1 text-deep/75">
        {DEMO
          ? t("Counted again after the end, from all the seats, tickets and payments.")
          : t("Read from the database after the end, not from the counters.")}
      </p>
      <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {run.checks.map(({ rule, ok }) => (
          <li key={rule} className="flex items-center gap-3 font-medium">
            {ok ? (
              <CircleCheck className="size-5 shrink-0 text-emerald-700" aria-label={t("Yes")} />
            ) : (
              <CircleX className="size-5 shrink-0 text-red-700" aria-label={t("No")} />
            )}
            {t(RULES[rule])}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Numbers({ run }: { run: Simulation }) {
  const { counts, speed } = run;
  const rows = (Object.keys(COUNTS) as (keyof typeof COUNTS)[]).flatMap((count) =>
    counts[count] ? [[t(COUNTS[count]), formatNumber(counts[count])]] : [],
  );
  if (counts.REFUNDED_CENTS) rows.push([t("Money that went back"), formatPrice(counts.REFUNDED_CENTS)]);
  // Two travellers with pauses between their steps say nothing about the speed
  const timed = speed !== null && speed.answers > 0 && run.scenario !== "ONE_SEAT";
  if (timed) {
    rows.push(
      [t("Answers in one second"), formatNumber(speed.perSecond)],
      [t("Half of the answers came within"), `${formatNumber(speed.halfMs)} ms`],
      [t("95 of 100 came within"), `${formatNumber(speed.most95Ms)} ms`],
      [t("99 of 100 came within"), `${formatNumber(speed.most99Ms)} ms`],
      [t("The slowest answer"), `${formatNumber(speed.longestMs)} ms`],
    );
  }
  return (
    <section aria-label={t("Numbers")} className={CARD}>
      <h3 className="text-xl font-bold tracking-tight">{t("Numbers")}</h3>
      <dl className="mt-3 divide-y divide-line">
        {rows.map(([name, value]) => (
          <div key={name} className="flex items-baseline justify-between gap-6 py-2.5">
            <dt className="text-deep/75">{name}</dt>
            <dd className="text-lg font-bold whitespace-nowrap tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {timed && <p className="mt-3 text-sm text-deep/75">{t("Measured inside the server, without the network.")}</p>}
    </section>
  );
}

function Events({ run }: { run: Simulation }) {
  if (run.events.length === 0) return null;
  return (
    <section aria-label={t("What happened")} className={CARD}>
      <h3 className="text-xl font-bold tracking-tight">{t("What happened")}</h3>
      <ol aria-live="polite" className="mt-3 grid gap-3">
        {run.events.map((event, index) => (
          // Events are only added at the end
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index} className="appear flex gap-4">
            <span className="w-14 shrink-0 text-right text-deep/75 tabular-nums">{seconds(event.atMs)} s</span>
            <span className="font-medium">{textOf(event)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Stage({ run }: { run: Simulation }) {
  const { title } = SCENARIOS[run.scenario];
  const state = {
    PREPARING: t("Preparing the flights"),
    RUNNING: t("Running"),
    DONE: t("Finished"),
    FAILED: t("Stopped"),
  }[run.state];
  return (
    <section aria-labelledby="stage" className="mt-8">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <h2 id="stage" className="text-3xl font-bold tracking-tight">
          {t(title)}
        </h2>
        <p
          role="status"
          className={`flex items-center gap-2.5 rounded-full px-3 py-1 font-semibold ${isRunning(run) ? "bg-emerald-100 text-emerald-900" : "bg-white"}`}
        >
          {isRunning(run) && <span aria-hidden="true" className="live-dot size-2.5 rounded-full bg-emerald-600" />}
          {state}
        </p>
        <p className="text-xl font-bold tabular-nums">{seconds(run.elapsedMs)} s</p>
        <p className="text-deep/75">{t("{{number}} travellers", { number: formatNumber(run.travellers) })}</p>
      </div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid gap-5">
          <Verdict run={run} />
          {run.cabins.length > 0 && (
            <div className="grid gap-3">
              <ColourKey />
              <div className={`grid gap-4 ${run.cabins.length > 1 ? "sm:grid-cols-2" : ""}`}>
                {run.cabins.map((cabin) => (
                  <CabinPicture key={cabin.flight} cabin={cabin} />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="grid gap-5">
          <Events run={run} />
          <Numbers run={run} />
        </div>
      </div>
    </section>
  );
}

/** Everybody can put Meltemi under pressure here and see what it does. */
export function SimulationPage() {
  useTitle(t("Simulation"));
  const queryClient = useQueryClient();
  const latest = useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => fetchSimulation(signal),
    refetchInterval: ({ state }) => (isRunning(state.data) ? WHILE_IT_RUNS_MS : OTHERWISE_MS),
  });
  const start = useMutation({
    mutationFn: startSimulation,
    onSuccess: (run) => queryClient.setQueryData<Simulation>(KEY, run),
    // Somebody else was faster, so the page shows that one
    onError: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const off = latest.error instanceof ApiFailure && latest.error.code === "SIMULATION_OFF";

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-10 pb-16 sm:px-6 sm:pt-14">
      <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">{t("Put Meltemi under pressure")}</h1>
      <p className="mt-3 max-w-3xl text-lg text-deep/75">
        {DEMO
          ? t(
              "In this demo the travellers run inside of your browser, with the same rules but without a database. In the real Meltemi they press on MongoDB at the same moment.",
            )
          : t(
              "The travellers are invented, but the code and the database are the real ones. A simulation has flights of its own, so it never touches a real booking.",
            )}
      </p>
      {latest.isError && !latest.data ? (
        <div className={`mt-8 max-w-3xl ${CARD}`}>
          {off ? (
            <p>{t(failureMessage(latest.error))}</p>
          ) : (
            <Problem error={latest.error} retry={() => latest.refetch()} busy={latest.isFetching} />
          )}
        </div>
      ) : (
        <>
          <div className="mt-4 max-w-3xl">
            <FormMessage>{start.isError ? failureMessage(start.error) : undefined}</FormMessage>
          </div>
          {latest.data && <Stage key={latest.data.runId} run={latest.data} />}
          <section aria-labelledby="scenarios" className="mt-10">
            <h2 id="scenarios" className="text-3xl font-bold tracking-tight">
              {t("Choose what happens")}
            </h2>
            <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(SCENARIOS) as Scenario[]).map((scenario) => (
                <ScenarioCard
                  key={scenario}
                  scenario={scenario}
                  busy={start.isPending || isRunning(latest.data)}
                  onStart={() => {
                    start.mutate(scenario);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
