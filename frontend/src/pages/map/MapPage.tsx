import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Clock, Route as RouteIcon } from "lucide-react";
import { lazy, Suspense, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { AREAS, HUB, useAirports } from "../../airports";
import { type Airport, type Area, type Destination, fetchDestinations } from "../../api";
import { Photo } from "../../art/Photo";
import { AirportOptions } from "../../components/AirportOptions";
import { ButtonLink } from "../../components/Button";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { formatDay, formatDuration, formatNumber, formatShortPrice } from "../../format";
import { t, words } from "../../language";
import { distanceKm } from "./geo";

// The library of the map is large, so the list appears first
const WorldMap = lazy(async () => ({ default: (await import("./WorldMap")).WorldMap }));

/** The chosen city with its best flight. */
function Chosen({ from, to, destination }: { from: Airport; to: Airport; destination: Destination }) {
  const search = new URLSearchParams({ from: from.code, to: to.code, date: destination.date });
  return (
    <section aria-label={t("Your choice")} className="appear overflow-hidden rounded-2xl bg-white shadow-lg shadow-aegean/15">
      <div className="relative h-32">
        <Photo name={to.code} />
      </div>
      <div className="p-5">
        <div className="flex items-baseline justify-between gap-4 text-2xl font-bold tracking-tight">
          <h2>{to.city}</h2>
          <p className="tabular-nums">
            <span className="text-base font-medium tracking-normal text-deep/75">{t("from")}</span>{" "}
            {formatShortPrice(destination.lowestPriceCents)}
          </p>
        </div>
        <ul className="mt-3 grid gap-2">
          <li className="flex items-center gap-3">
            <CalendarDays className="size-5 text-aegean" aria-hidden="true" />
            {formatDay(destination.date)}
          </li>
          <li className="flex items-center gap-3">
            <Clock className="size-5 text-aegean" aria-hidden="true" />
            {formatDuration(destination.durationMinutes)}
          </li>
          <li className="flex items-center gap-3">
            <RouteIcon className="size-5 text-aegean" aria-hidden="true" />
            {t("{{distance}} km from {{city}}", {
              distance: formatNumber(Math.round(distanceKm(from, to))),
              city: from.city,
            })}
          </li>
        </ul>
        <div className="mt-5 grid">
          <ButtonLink to={`/?${search}`} label={t("See flights to {{city}}", { city: to.city })}>
            {t("See flights")}
            <ArrowRight className="size-5" aria-hidden="true" />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

function Network({ airports }: { airports: Airport[] }) {
  // The choice lives in the address, so it can be shared and the back button returns to it
  const [params, setParams] = useSearchParams();
  const [wanted, setArea] = useState<Area>();
  const panel = useRef<HTMLDivElement>(null);
  const byCode = (code: string | null) => airports.find((airport) => airport.code === code);
  const origin = byCode(params.get("from")) ?? byCode(HUB) ?? airports[0]!;
  const destinations = useQuery({
    queryKey: ["destinations", origin.code],
    queryFn: ({ signal }) => fetchDestinations(origin.code, signal),
  });
  const destination = destinations.data?.find((one) => one.airport === params.get("to"));
  const chosen = destination && byCode(destination.airport);
  const areaOf = (code: string) => byCode(code)?.area;
  // Only the parts of the world that this airport has flights to. With one of them there is nothing to choose
  const areas = AREAS.filter(({ area }) => destinations.data?.some((one) => areaOf(one.airport) === area));
  const area = areas.length > 1 && areas.some((one) => one.area === wanted) ? wanted : undefined;
  const shown = destinations.data?.filter((one) => !area || areaOf(one.airport) === area);
  const choose = (to: string) => setParams({ from: origin.code, to }, { replace: true });

  return (
    <main className="grid flex-1 lg:h-[calc(100dvh-5rem)] lg:flex-none lg:grid-cols-[25rem_1fr]">
      <div className="relative h-[52dvh] min-h-80 bg-[#c3dffb] lg:order-2 lg:h-auto">
        <Suspense fallback={<p className="flex size-full items-center justify-center">{t("Drawing the map...")}</p>}>
          <WorldMap
            airports={airports}
            origin={origin}
            destinations={destinations.data ?? NOTHING}
            chosen={chosen}
            area={area}
            onChoose={choose}
          />
        </Suspense>
      </div>

      <div ref={panel} className="grid content-start gap-5 px-4 py-6 sm:px-6 lg:overflow-y-auto">
        <h1 className="text-4xl font-bold tracking-tight">{t("Where can you go?")}</h1>
        <div>
          <label htmlFor="map-from" className="font-medium">
            {t("From")}
          </label>
          <select
            id="map-from"
            value={origin.code}
            onChange={(event) => setParams({ from: event.target.value }, { replace: true })}
            className="mt-1.5 block h-12 w-full rounded-xl border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean"
          >
            <AirportOptions airports={airports} />
          </select>
        </div>
        {areas.length > 1 && (
          <div role="group" aria-label={t("Part of the world")} className="flex flex-wrap gap-2">
            {[{ area: undefined, text: words("World") }, ...areas].map(({ area: one, text }) => (
              <button
                key={text}
                type="button"
                aria-pressed={one === area}
                onClick={() => {
                  setArea(one);
                  setParams({ from: origin.code }, { replace: true });
                }}
                className="min-h-11 rounded-full border border-field bg-white px-4 font-medium hover:border-aegean hover:bg-foam focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean aria-pressed:border-aegean aria-pressed:bg-aegean aria-pressed:text-white"
              >
                {t(text)}
              </button>
            ))}
          </div>
        )}

        <div aria-live="polite">
          {destination && chosen ? (
            <Chosen key={chosen.code} from={origin} to={chosen} destination={destination} />
          ) : (
            destinations.data &&
            destinations.data.length > 0 && <p className="text-deep/75">{t("Choose a city on the map or in the list.")}</p>
          )}
        </div>

        {destinations.isPending && <p>{t("Looking for flights...")}</p>}
        {destinations.isError && (
          <Problem error={destinations.error} retry={() => destinations.refetch()} busy={destinations.isFetching} />
        )}
        {destinations.data?.length === 0 && (
          <p className="rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10">
            {t("There are no flights from {{city}} in the coming weeks.", { city: origin.city })}
          </p>
        )}
        <ul className="grid gap-2">
          {shown?.map(({ airport: code, lowestPriceCents }) => (
            <li key={code}>
              <button
                type="button"
                aria-pressed={code === chosen?.code}
                onClick={() => {
                  choose(code);
                  // The map and the choice are above the list, on a phone also out of sight
                  window.scrollTo({ top: 0, behavior: "smooth" });
                  if (panel.current) panel.current.scrollTop = 0;
                }}
                className="flex min-h-14 w-full items-center justify-between gap-4 rounded-xl border-2 border-transparent bg-white px-4 text-left shadow-sm shadow-aegean/10 hover:border-aegean/40 focus-visible:outline-2 focus-visible:outline-aegean aria-pressed:border-aegean"
              >
                <span className="font-semibold">{byCode(code)?.city ?? code}</span>{" "}
                <span className="tabular-nums">
                  <span className="text-sm text-deep/75">{t("from")}</span>{" "}
                  <span className="font-bold">{formatShortPrice(lowestPriceCents)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

/** One empty list for every drawing, so the map does not see a change that is none */
const NOTHING: Destination[] = [];

export function MapPage() {
  const airports = useAirports();
  useTitle(t("Map"));
  if (airports.data) return <Network airports={airports.data} />;
  return (
    <Page title={t("Map")}>
      {airports.isError ? (
        <Problem error={airports.error} retry={() => airports.refetch()} busy={airports.isFetching} />
      ) : (
        <p>{t("Loading the airports...")}</p>
      )}
    </Page>
  );
}
