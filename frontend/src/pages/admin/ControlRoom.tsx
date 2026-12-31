import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type SubmitEvent, useId, useState } from "react";
import { HUB, useCity } from "../../airports";
import {
  ApiFailure,
  backToRealTime,
  changeOperations,
  changeSpeed,
  type FlightStatus,
  fetchBoard,
  type Operations,
} from "../../api";
import { Button, ButtonLink } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { failureMessage } from "../../formErrors";
import { formatHubClock, TIMES, timeOf } from "../../format";
import { t, type Words } from "../../language";
import { useTime } from "../../time";
import { showToast } from "../../toasts";
import { aheadOf, type Reading, readingOf, useRefresh, useWorld, WORLD_KEY, worldTime } from "../../world";
import { StagePill } from "../live/StagePill";

const SPEEDS = [1, 10, 60];
const DEPARTURES_KEY = ["board", "departures", HUB];
const INPUT =
  "h-12 rounded-xl border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean aria-invalid:border-red-700";

/** Draws itself every second, so it is a small component of its own. */
function Clock({ world }: { world: Reading }) {
  const time = useTime();
  return <p className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{formatHubClock(worldTime(world, time))}</p>;
}

function TimeOfTheAirline({ world }: { world: Reading }) {
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (speed: number | null) => (speed === null ? backToRealTime() : changeSpeed(speed)),
    onSuccess: (answer) => {
      queryClient.setQueryData(WORLD_KEY, readingOf(answer));
      // Every list of flights depends on the time
      void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== WORLD_KEY[0] });
    },
  });
  const simulated = world.speed > 1 || aheadOf(world) >= 60_000;

  return (
    <section aria-labelledby="airline-time" className="mt-8 rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10 sm:p-6">
      <h2 id="airline-time" className="text-2xl font-bold tracking-tight">
        {t("Time of the airline")}
      </h2>
      <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-4">
        <div>
          <Clock world={world} />
          <p className="mt-1 text-deep/75">{simulated ? t("Simulated time in Athens") : t("Real time in Athens")}</p>
        </div>
        <div role="group" aria-label={t("Speed of time")} className="flex gap-1 rounded-2xl bg-foam p-1">
          {SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              aria-pressed={world.speed === speed}
              aria-label={t("{{speed}} times as fast", { speed })}
              disabled={change.isPending}
              onClick={() => change.mutate(speed)}
              className="min-h-12 min-w-16 rounded-xl px-4 font-semibold tabular-nums hover:bg-white focus-visible:outline-2 focus-visible:outline-aegean disabled:opacity-60 aria-pressed:bg-aegean aria-pressed:text-white"
            >
              {TIMES + speed}
            </button>
          ))}
        </div>
        {simulated && (
          <Button secondary disabled={change.isPending} onClick={() => change.mutate(null)}>
            {t("Back to real time")}
          </Button>
        )}
      </div>
      <p className="mt-4 max-w-3xl text-deep/75">
        {t(
          "Only the flights live in this time. A passenger still has ten real minutes to pay, at any speed. The airline can run up to seven days ahead.",
        )}
      </p>
      <FormMessage>{change.isError ? failureMessage(change.error) : undefined}</FormMessage>
    </section>
  );
}

const NUMBER = /^\d{1,3}$/;
const GATE = /^[A-Z]?[1-9]\d?$/;

/** Empty means that the airline decides. Returns the name of the field that is wrong. */
function readOperations(delay: string, gate: string): Operations | "delay" | "gate" {
  const minutes = delay.trim() === "" ? null : NUMBER.test(delay.trim()) ? Number(delay) : Number.NaN;
  if (minutes !== null && !(minutes <= 300)) return "delay";
  const door = gate.trim().toUpperCase();
  if (door !== "" && !GATE.test(door)) return "gate";
  return { delayMinutes: minutes, gate: door === "" ? null : door };
}

function ChangePanel({ flight, close }: { flight: FlightStatus; close: () => void }) {
  const id = useId();
  const queryClient = useQueryClient();
  const [delay, setDelay] = useState(flight.delayMinutes > 0 ? String(flight.delayMinutes) : "");
  const [gate, setGate] = useState(flight.gate ?? "");
  const [wrong, setWrong] = useState<"delay" | "gate">();
  const save = useMutation({
    mutationFn: (operations: Operations) => changeOperations(flight.code, operations),
    onSuccess: () => {
      showToast(t("The changes of {{flight}} were saved.", { flight: flight.code }));
      close();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: DEPARTURES_KEY }),
  });

  function submit(event: SubmitEvent) {
    event.preventDefault();
    const operations = readOperations(delay, gate);
    setWrong(typeof operations === "string" ? operations : undefined);
    if (typeof operations !== "string") save.mutate(operations);
  }

  const departed = save.error instanceof ApiFailure && save.error.code === "FLIGHT_DEPARTED";
  const problem: Words | undefined = departed
    ? "This flight has left its gate, so nothing about it can change."
    : save.isError
      ? failureMessage(save.error)
      : undefined;

  return (
    <form onSubmit={submit} noValidate className="mt-4 grid gap-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-end gap-3">
        <label htmlFor={`${id}-delay`} className="grid gap-1 font-medium">
          {t("Delay in minutes")}
          <input
            id={`${id}-delay`}
            value={delay}
            onChange={(event) => setDelay(event.target.value)}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={wrong === "delay" ? true : undefined}
            aria-describedby={`${id}-hint`}
            className={`${INPUT} w-32`}
          />
        </label>
        <label htmlFor={`${id}-gate`} className="grid gap-1 font-medium">
          {t("Gate")}
          <input
            id={`${id}-gate`}
            value={gate}
            onChange={(event) => setGate(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            aria-invalid={wrong === "gate" ? true : undefined}
            aria-describedby={`${id}-hint`}
            className={`${INPUT} w-24`}
          />
        </label>
        <Button type="submit" disabled={save.isPending}>
          {t("Save")}
        </Button>
        <Button secondary onClick={close}>
          {t("Cancel")}
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-sm text-deep/75">
        {t("Leave a field empty, and the airline decides it again.")}
      </p>
      {wrong && (
        <p role="alert" className="text-sm text-red-700">
          {wrong === "delay" ? t("Write a delay from 0 to 300 minutes.") : t("Write a gate like B7 or 12.")}
        </p>
      )}
      <FormMessage>{problem}</FormMessage>
    </form>
  );
}

function DepartureRow({ flight }: { flight: FlightStatus }) {
  const city = useCity();
  const [open, setOpen] = useState(false);
  const late = flight.delayMinutes > 0;
  // After the gate nothing can change, so the button would only disappoint
  const canChange = ["SCHEDULED", "CHECK_IN_OPEN", "BOARDING", "GATE_CLOSED"].includes(flight.stage);

  return (
    <li className="py-4">
      <div className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[7rem_1fr_5rem_12rem_auto]">
        <p className="tabular-nums">
          <span className={late ? "text-deep/60 line-through" : "text-lg font-bold"}>{timeOf(flight.departure)}</span>
          {late && <span className="ml-2 text-lg font-bold text-amber-800">{timeOf(flight.expectedDeparture)}</span>}
        </p>
        <p>
          <span className="font-semibold">{city(flight.destination)}</span>{" "}
          <span className="text-deep/75 tabular-nums">{flight.code}</span>
          {late && (
            <span className="block text-sm text-amber-800">
              {t("{{minutes}} minutes late", { minutes: flight.delayMinutes })}
            </span>
          )}
        </p>
        <p className="tabular-nums">
          <span className="text-sm text-deep/75">{t("Gate")}</span>{" "}
          <span className="font-bold">{flight.gate ?? "-"}</span>
        </p>
        <p>
          <StagePill stage={flight.stage} />
        </p>
        <div className="flex flex-wrap gap-2 sm:min-w-56 sm:justify-end">
          {canChange && !open && (
            <>
              <Button secondary onClick={() => setOpen(true)} aria-label={t("Change {{flight}}", { flight: flight.code })}>
                {t("Change")}
              </Button>
              <ButtonLink
                to={`/admin/gate/${flight.code}`}
                secondary={flight.stage !== "BOARDING"}
                label={t("Gate of {{flight}}", { flight: flight.code })}
              >
                {t("Gate")}
              </ButtonLink>
            </>
          )}
        </div>
      </div>
      {open && <ChangePanel flight={flight} close={() => setOpen(false)} />}
    </li>
  );
}

function Departures() {
  const departures = useQuery({
    queryKey: DEPARTURES_KEY,
    queryFn: ({ signal }) => fetchBoard(HUB, "departures", signal),
    refetchInterval: useRefresh(),
  });
  return (
    <section aria-labelledby="departures" className="mt-10">
      <h2 id="departures" className="text-2xl font-bold tracking-tight">
        {t("Departures from Athens")}
      </h2>
      {departures.data ? (
        <>
          {departures.data.length === 0 && <p className="mt-4">{t("Nothing leaves in the next twelve hours.")}</p>}
          <ul className="mt-4 divide-y divide-line rounded-2xl bg-white px-5 shadow-lg shadow-aegean/10 sm:px-6">
            {departures.data.map((flight) => (
              <DepartureRow key={flight.code} flight={flight} />
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-4">
          {departures.isError ? (
            <Problem error={departures.error} retry={() => departures.refetch()} busy={departures.isFetching} />
          ) : (
            <p>{t("Loading the flights...")}</p>
          )}
        </div>
      )}
    </section>
  );
}

/** Where an administrator sets the speed of time and sees every flight of the hub go through its stages. */
export function ControlRoom() {
  const world = useWorld();
  useTitle(t("Control room"));
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-10 pb-16 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t("Control room")}</h1>
      {world.data ? (
        <TimeOfTheAirline world={world.data} />
      ) : (
        world.isError && (
          <div className="mt-8">
            <Problem error={world.error} retry={() => world.refetch()} busy={world.isFetching} />
          </div>
        )
      )}
      <Departures />
    </main>
  );
}
