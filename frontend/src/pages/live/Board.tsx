import { useQuery } from "@tanstack/react-query";
import { PlaneLanding, PlaneTakeoff } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { HUB, useCity } from "../../airports";
import { type Airport, type Direction, type FlightStatus, fetchBoard, STAGES, type Stage } from "../../api";
import { AirportOptions } from "../../components/AirportOptions";
import { Button } from "../../components/Button";
import { Problem } from "../../components/Problem";
import { SearchField } from "../../components/SearchField";
import { matches, useAirportNames } from "../../flightSearch";
import { formatNumber, localTime, timeOf } from "../../format";
import { t, type Words, words } from "../../language";
import { STAGE_WORDS } from "../../stages";
import { useRefresh, useWorldTime } from "../../world";
import { Flaps } from "./Flaps";

const ROWS = 10;
const PLACES = { time: 5, city: 16, code: 10, gate: 3, status: 16 };
/** The fields of a line. A phone has less room, so there the last two go under the others */
const LINE: Record<Direction, string> = {
  departures:
    "grid grid-cols-[repeat(3,max-content)] justify-between gap-x-2 gap-y-1.5 lg:grid-cols-[repeat(5,max-content)] xl:grid-cols-[repeat(6,max-content)]",
  // Without a gate, because the only one that a flight has is in the city where it started
  arrivals:
    "grid grid-cols-[repeat(2,max-content)] gap-x-4 gap-y-1.5 lg:grid-cols-[repeat(4,max-content)] lg:justify-between xl:grid-cols-[repeat(5,max-content)]",
};

/** What a flight waits for on this board. Who waits for an arrival does not care about the boarding elsewhere. */
const isWaiting = (stage: Stage, direction: Direction) =>
  STAGES.indexOf(stage) < STAGES.indexOf(direction === "departures" ? "BOARDING" : "TAKEOFF");

/** What the last field says, and its colour. A flight that waits for its new time is late, and later its stage counts. */
function statusOf({ stage, delayMinutes }: FlightStatus, direction: Direction): { text: Words; colour: string } {
  if (isWaiting(stage, direction)) {
    if (delayMinutes > 0) return { text: words("Delayed"), colour: "text-amber-300" };
    return { text: direction === "arrivals" ? STAGE_WORDS.SCHEDULED : STAGE_WORDS[stage], colour: "text-white" };
  }
  const colour = stage === "BOARDING" ? "text-amber-300" : stage === "GATE_CLOSED" ? "text-red-300" : "text-white";
  return { text: STAGE_WORDS[stage], colour };
}

function Line({ flight, direction }: { flight: FlightStatus; direction: Direction }) {
  const cityOf = useCity();
  const leaving = direction === "departures";
  const city = cityOf(leaving ? flight.destination : flight.origin);
  const time = timeOf(leaving ? flight.departure : flight.arrival);
  const expected = timeOf(leaving ? flight.expectedDeparture : flight.expectedArrival);
  const late = flight.delayMinutes > 0;
  const { text, colour } = statusOf(flight, direction);
  const status = t(text);
  const gate = leaving && flight.gate;
  return (
    <li>
      <Link
        to={`/flights/${flight.code}`}
        className="block rounded-lg px-2 py-2 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-white"
      >
        <span className="sr-only">
          {[time, city, flight.code, gate && `${t("Gate")} ${gate}`, status, late && `${t("New time")} ${expected}`]
            .filter(Boolean)
            .join(", ")}
        </span>
        <span className={LINE[direction]}>
          <Flaps text={time} places={PLACES.time} className={late ? "text-white/60" : ""} />
          <Flaps text={city} places={PLACES.city} />
          <Flaps text={flight.code} places={PLACES.code} className="max-xl:hidden" />
          {leaving && <Flaps text={flight.gate ?? ""} places={PLACES.gate} />}
          <Flaps text={late ? expected : ""} places={PLACES.time} className="text-amber-300" />
          <Flaps text={status} places={PLACES.status} className={colour} />
        </span>
      </Link>
    </li>
  );
}

/** Draws itself every second, so it is a small component of its own. */
function AirportClock({ timeZone }: { timeZone: string }) {
  const time = timeOf(localTime(useWorldTime(), timeZone));
  return (
    <p className="text-lg [--flap:1.1rem]">
      <span className="sr-only">{t("Local time {{time}}", { time })}</span>
      <Flaps text={time} places={PLACES.time} className="font-bold" />
    </p>
  );
}

const HEAD = "text-xs font-semibold tracking-wider text-white/70 uppercase";

/** The board of an airport, with letters that turn like on the old ones. */
export function Board({ airports }: { airports: Airport[] }) {
  const [code, setCode] = useState(HUB);
  const [direction, setDirection] = useState<Direction>("departures");
  const [rows, setRows] = useState(ROWS);
  const [question, setQuestion] = useState("");
  const namesOf = useAirportNames();
  const board = useQuery({
    queryKey: ["board", direction, code],
    queryFn: ({ signal }) => fetchBoard(code, direction, signal),
    refetchInterval: useRefresh(),
  });
  const airport = airports.find((one) => one.code === code);
  const leaving = direction === "departures";
  // Everybody on this board is at the same airport, so only the other city says something about a flight
  const found = board.data?.filter((flight) =>
    matches(question, [flight.code, namesOf(leaving ? flight.destination : flight.origin)]),
  );
  const searching = question.trim() !== "";

  function search(next: string) {
    setQuestion(next);
    setRows(ROWS);
  }

  return (
    <section aria-labelledby="board" className="rounded-2xl bg-deep p-3 text-white shadow-xl shadow-deep/30 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-2">
        <div className="flex items-center gap-4">
          <h2 id="board" className="text-2xl font-bold tracking-tight sm:text-3xl">
            {leaving ? t("Departures") : t("Arrivals")}
          </h2>
          {airport && <AirportClock timeZone={airport.timeZone} />}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label={t("Airport")}
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setRows(ROWS);
            }}
            className="h-12 rounded-xl border border-white/40 bg-deep px-3 text-base focus-visible:outline-2 focus-visible:outline-white"
          >
            <AirportOptions airports={airports} />
          </select>
          <div role="group" aria-label={t("Which flights")} className="flex gap-1 rounded-xl bg-white/10 p-1">
            {(
              [
                { value: "departures", text: "Departures", icon: PlaneTakeoff },
                { value: "arrivals", text: "Arrivals", icon: PlaneLanding },
              ] as const
            ).map(({ value, text, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-label={t(text)}
                title={t(text)}
                aria-pressed={direction === value}
                onClick={() => setDirection(value)}
                className="flex size-11 items-center justify-center rounded-lg hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white aria-pressed:bg-white aria-pressed:text-deep"
              >
                <Icon className="size-5" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 max-w-md px-2">
        <SearchField
          dark
          label={t("City, airport or flight")}
          value={question}
          onChange={search}
          result={
            searching && found && board.data
              ? t("{{found}} of {{all}} flights", { found: formatNumber(found.length), all: formatNumber(board.data.length) })
              : undefined
          }
        />
      </div>

      <div className="mt-3 font-semibold [--flap:clamp(0.5rem,2.75vw,1.1rem)] text-(length:--flap) lg:[--flap:1rem] xl:[--flap:1.12rem]">
        <div aria-hidden="true" className={`${LINE[direction]} px-2 pb-2 max-lg:hidden`}>
          <span className={`${HEAD} w-[calc(var(--flap)*5+4px)]`}>{t("Time")}</span>
          <span className={`${HEAD} w-[calc(var(--flap)*16+15px)]`}>{leaving ? t("To") : t("From")}</span>
          <span className={`${HEAD} w-[calc(var(--flap)*10+9px)] max-xl:hidden`}>{t("Flight")}</span>
          {leaving && <span className={`${HEAD} w-[calc(var(--flap)*3+2px)]`}>{t("Gate")}</span>}
          <span className={`${HEAD} w-[calc(var(--flap)*5+4px)]`}>{t("New time")}</span>
          <span className={`${HEAD} w-[calc(var(--flap)*16+15px)]`}>{t("Status")}</span>
        </div>
        {found ? (
          // Another airport or direction is another board, so all of its letters turn
          <ul key={`${direction}${code}`} className="divide-y divide-white/10">
            {found.slice(0, rows).map((flight) => (
              <Line key={flight.code} flight={flight} direction={direction} />
            ))}
          </ul>
        ) : (
          <div className="px-2 py-4 text-base">
            {board.isError ? (
              <div className="rounded-xl bg-white p-4 text-deep">
                <Problem error={board.error} retry={() => board.refetch()} busy={board.isFetching} />
              </div>
            ) : (
              t("Loading the flights...")
            )}
          </div>
        )}
      </div>
      {board.data?.length === 0 && <p className="px-2 py-4">{t("No flights in the next twelve hours.")}</p>}
      {searching && found?.length === 0 && board.data && board.data.length > 0 && (
        <p className="px-2 py-4">{t("No flight of the next twelve hours matches. Try the other direction or another airport.")}</p>
      )}
      {found && found.length > rows && (
        <div className="mt-4 flex justify-center">
          <Button secondary onClick={() => setRows(rows + ROWS)}>
            {t("Show more flights")}
          </Button>
        </div>
      )}
    </section>
  );
}
