import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router";
import { useAirports } from "../../airports";
import { type Airport, fetchAirborne } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { landingDay, timeOf } from "../../format";
import { t } from "../../language";
import { type Reading, useRefresh, useWorld } from "../../world";
import { Fragile } from "../seats/Fragile";
import { Board } from "./Board";
import type { OnMap } from "./LiveMap";
import { StagePill } from "./StagePill";
import { Telemetry } from "./Telemetry";

// The library of the map is large, so the list appears first
const LiveMap = lazy(async () => ({ default: (await import("./LiveMap")).LiveMap }));

function Chosen({ one, onClose }: { one: OnMap; onClose: () => void }) {
  const { flight, from, to } = one;
  return (
    <section aria-label={t("Your choice")} className="appear rounded-2xl bg-white p-5 shadow-lg shadow-aegean/15">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t("{{from}} to {{to}}", { from: from.city, to: to.city })}</h2>
          <p className="text-deep/75 tabular-nums">{flight.code}</p>
        </div>
        <StagePill stage={flight.stage} />
      </div>
      <div className="mt-4">
        <Telemetry course={one} from={from} to={to} />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink to={`/flights/${flight.code}`}>
          {t("Flight status")}
          <ArrowRight className="size-5" aria-hidden="true" />
        </ButtonLink>
        <button
          type="button"
          onClick={onClose}
          className="min-h-12 rounded-xl px-4 font-semibold text-aegean hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean"
        >
          {t("Whole world")}
        </button>
      </div>
    </section>
  );
}

function InTheAir({ airports, world }: { airports: Airport[]; world: Reading }) {
  // The choice lives in the address, so it can be shared
  const [params, setParams] = useSearchParams();
  const airborne = useQuery({
    queryKey: ["airborne"],
    queryFn: ({ signal }) => fetchAirborne(signal),
    refetchInterval: useRefresh(),
  });
  const byCode = new Map(airports.map((airport) => [airport.code, airport]));
  const flights = (airborne.data ?? []).flatMap((course): OnMap[] => {
    const [from, to] = [byCode.get(course.flight.origin), byCode.get(course.flight.destination)];
    return from && to ? [{ ...course, from, to }] : [];
  });
  const chosen = flights.find(({ flight }) => flight.code === params.get("flight"));
  const choose = (code?: string) => setParams(code ? { flight: code } : {}, { replace: true });

  return (
    <div className="grid lg:h-[min(46rem,calc(100dvh-9rem))] lg:grid-cols-[25rem_1fr]">
      <div className="relative h-[48dvh] min-h-80 bg-[#c3dffb] lg:order-2 lg:h-auto">
        <Fragile onFailure={() => {}}>
          <Suspense fallback={<p className="flex size-full items-center justify-center">{t("Drawing the map...")}</p>}>
            <LiveMap flights={flights} world={world} chosen={chosen} onChoose={choose} />
          </Suspense>
        </Fragile>
      </div>
      <div className="grid content-start gap-4 px-4 py-6 sm:px-6 lg:overflow-y-auto">
        <div>
          <h1 className="text-4xl font-bold tracking-tight">{t("In the air now")}</h1>
          <p className="mt-2 text-deep/75">
            {airborne.data?.length === 0
              ? t("No flight is in the air right now.")
              : t("The aircraft of Meltemi are simulated. They fly exactly by the timetable.")}
          </p>
        </div>
        {chosen && <Chosen key={chosen.flight.code} one={chosen} onClose={() => choose()} />}
        {airborne.isPending && <p>{t("Loading the flights...")}</p>}
        {airborne.isError && (
          <Problem error={airborne.error} retry={() => airborne.refetch()} busy={airborne.isFetching} />
        )}
        <ul className="grid gap-2">
          {flights.map(({ flight, from, to }) => {
            const day = landingDay(flight.expectedDeparture, flight.expectedArrival);
            return (
              <li key={flight.code}>
                <button
                  type="button"
                  aria-pressed={flight.code === chosen?.flight.code}
                  onClick={() => choose(flight.code)}
                  className="w-full rounded-xl border-2 border-transparent bg-white px-4 py-3 text-left shadow-sm shadow-aegean/10 hover:border-aegean/40 focus-visible:outline-2 focus-visible:outline-aegean aria-pressed:border-aegean"
                >
                  <span className="block font-semibold">{t("{{from}} to {{to}}", { from: from.city, to: to.city })}</span>
                  <span className="text-sm text-deep/75 tabular-nums">
                    {flight.code}, {t("arrives at {{time}}", { time: timeOf(flight.expectedArrival) })}
                    {day && ` (${day})`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Where the flights are right now: a map of the ones in the air, and the board of every airport. */
export function LivePage() {
  const airports = useAirports();
  const world = useWorld();
  useTitle(t("Live flights"));
  if (!airports.data || !world.data) {
    const broken = [airports, world].find((query) => query.isError);
    return (
      <Page title={t("Live flights")}>
        {broken ? (
          <Problem error={broken.error} retry={() => broken.refetch()} busy={broken.isFetching} />
        ) : (
          <p>{t("Loading the flights...")}</p>
        )}
      </Page>
    );
  }
  return (
    <main className="flex-1 pb-16">
      <InTheAir airports={airports.data} world={world.data} />
      <div className="mx-auto mt-10 max-w-7xl px-2 sm:px-6">
        <Board airports={airports.data} />
      </div>
    </main>
  );
}
