import { ChevronLeft, ChevronRight, Moon, Pause, Play, Sun, Sunrise, Sunset } from "lucide-react";
import { lazy, type RefObject, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { HUB, useAirports } from "../../airports";
import type { Airport } from "../../api";
import { formatNumber, localTime, timeOf } from "../../format";
import { t, type Words } from "../../language";
import { calm } from "../../motion";
import { useDay, useWorld, useWorldTime } from "../../world";
import { useAirborne } from "../live/useAirborne";
import { distanceKm } from "../map/geo";
import { canDraw3D } from "../seats/cabinChoice";
import { Fragile } from "../seats/Fragile";
import { type Light, lightAt } from "./sun";

// The library of the globe and its pictures are large, so they arrive when somebody comes near
const Globe = lazy(async () => ({ default: (await import("./Globe")).Globe }));

/** The cities that the globe visits by itself, once around the world */
const TOUR = ["HND", "SYD", "SIN", "DEL", "DXB", "CPT", "LHR", "KEF", "GIG", "JFK", "MEX", "LAX"];
const VISIT_MS = 7_000;

const LIGHTS: Record<Light, { icon: typeof Sun; text: Words }> = {
  DAY: { icon: Sun, text: "It is day" },
  DUSK: { icon: Sunset, text: "The sun has just set" },
  NIGHT: { icon: Moon, text: "It is night" },
  DAWN: { icon: Sunrise, text: "The sun is about to rise" },
};

const ROUND =
  "flex size-12 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** Whether a part of the page is on the screen, or was close to it once. */
function useSight(part: RefObject<HTMLElement | null>) {
  const [sight, setSight] = useState({ near: false, now: false });
  useEffect(() => {
    if (!part.current || typeof IntersectionObserver === "undefined") return;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        const now = entry?.isIntersecting ?? false;
        setSight((before) => ({ near: before.near || now, now }));
      },
      { rootMargin: "300px" },
    );
    watcher.observe(part.current);
    return () => watcher.disconnect();
  }, [part]);
  return sight;
}

/** The clock and the light of one city. It draws itself again every second, and the globe beside it does not. */
function CityNow({ city, hub }: { city: Airport; hub: Airport }) {
  const time = useWorldTime();
  const { icon: Icon, text } = LIGHTS[lightAt(city, time)];
  return (
    <>
      <h3 className="text-4xl font-bold tracking-tight">{city.city}</h3>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xl">
        <Icon className="size-6 text-amber-300" aria-hidden="true" />
        <span className="font-bold tabular-nums">{timeOf(localTime(time, city.timeZone))}</span>
        {t(text)}
      </p>
      {city !== hub && (
        <p className="mt-1 text-white/80">
          {t("{{distance}} km from {{city}}", {
            distance: formatNumber(Math.round(distanceKm(hub, city))),
            city: hub.city,
          })}
        </p>
      )}
    </>
  );
}

function Panel({ airports, hub, signedIn }: { airports: Airport[]; hub: Airport; signedIn: boolean }) {
  const part = useRef<HTMLElement>(null);
  const { near, now } = useSight(part);
  const world = useWorld().data;
  const { flights } = useAirborne(airports, near);
  const day = useDay();
  const [possible, setPossible] = useState(canDraw3D);
  const tour = TOUR.flatMap((code) => airports.find((airport) => airport.code === code) ?? []);
  const [code, setCode] = useState(TOUR[0]);
  const [playing, setPlaying] = useState(() => !calm());
  const city = airports.find((airport) => airport.code === code) ?? hub;

  /** From a city that is not on the tour, it goes on from one of its ends. */
  const visit = (step: 1 | -1) => {
    const index = tour.indexOf(city);
    setCode(tour.at(index === -1 ? Math.min(0, step) : (index + step) % tour.length)?.code);
  };
  function choose(step: 1 | -1) {
    setPlaying(false);
    visit(step);
  }
  const running = playing && now && possible && tour.length > 1;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => visit(1), VISIT_MS);
    return () => clearTimeout(timer);
  }, [running, code]);

  const search = `/?${new URLSearchParams({ from: city === hub ? "SKG" : HUB, to: city.code, date: day(1) })}`;
  return (
    <section
      ref={part}
      aria-labelledby="earth-now"
      className="relative mt-14 overflow-hidden rounded-3xl bg-radial-[circle_at_72%_45%] from-[#0c3186] to-deep to-60% text-white shadow-xl shadow-aegean/20"
    >
      <div className={`grid items-center ${possible ? "lg:grid-cols-[1fr_1.25fr]" : ""}`}>
        <div className={`p-6 sm:p-10 ${possible ? "max-lg:pt-0 sm:max-lg:pt-2" : ""}`}>
          <h2 id="earth-now" className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">
            {t("The world right now")}
          </h2>
          <p className="mt-4 max-w-md text-lg text-white/80">
            {t("The light is where the sun really is at this moment.")}{" "}
            {flights.length > 0 &&
              t("{{number}} of our aircraft are in the air.", { number: formatNumber(flights.length) })}
          </p>
          <div aria-live={running ? "off" : "polite"} className="mt-8 min-h-32">
            <CityNow city={city} hub={hub} />
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" aria-label={t("Previous city")} onClick={() => choose(-1)} className={ROUND}>
              <ChevronLeft className="size-6" aria-hidden="true" />
            </button>
            {possible && (
              <button
                type="button"
                aria-label={playing ? t("Stop the journey") : t("Travel around the world")}
                onClick={() => setPlaying(!playing)}
                className={ROUND}
              >
                {playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
              </button>
            )}
            <button type="button" aria-label={t("Next city")} onClick={() => choose(1)} className={ROUND}>
              <ChevronRight className="size-6" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              to={signedIn ? search : "/login"}
              state={signedIn ? undefined : { from: search }}
              className="inline-flex min-h-12 items-center rounded-xl bg-white px-6 font-semibold text-aegean hover:bg-foam focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {t("Flights to {{city}}", { city: city.city })}
            </Link>
            <Link
              to="/live"
              className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {t("Live flights")}
            </Link>
          </div>
        </div>
        {possible && (
          <div className="starry mx-auto aspect-square w-full max-w-160 max-lg:order-first">
            {near && (
              <Fragile onFailure={() => setPossible(false)}>
                <Suspense fallback={null}>
                  <Globe
                    airports={airports}
                    hub={hub}
                    city={city}
                    flights={flights}
                    world={world}
                    onChoose={(pressed) => {
                      setPlaying(false);
                      setCode(pressed.code);
                    }}
                    onTurn={() => setPlaying(false)}
                    onLost={() => setPossible(false)}
                  />
                </Suspense>
              </Fragile>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** The earth at this moment: where it is day, what time it is in our cities and which of our aircraft fly. */
export function EarthNow({ signedIn }: { signedIn: boolean }) {
  const { data } = useAirports();
  const hub = data?.find((airport) => airport.code === HUB);
  // The page is complete without it, so nobody has to wait or to read about a problem
  return data && hub ? <Panel airports={data} hub={hub} signedIn={signedIn} /> : null;
}
