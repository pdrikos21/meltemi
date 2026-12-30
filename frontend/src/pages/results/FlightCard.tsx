import { ArrowRight, Plane } from "lucide-react";
import type { SearchResult } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Logo } from "../../components/Logo";
import { dayOf, formatDuration, formatPrice, timeOf } from "../../format";
import { t } from "../../language";

const CARD = "relative grid rounded-2xl bg-white shadow-lg shadow-aegean/10 lg:grid-cols-[1fr_21rem]";

function seatsText(seats: number): string {
  if (seats === 1) return t("Last seat");
  return t(seats < 10 ? "Only {{number}} seats left" : "{{number}} seats free", { number: seats });
}

function Stop({ time, airport, city, nextDay }: { time: string; airport: string; city: string; nextDay?: boolean }) {
  return (
    <div>
      <p className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{timeOf(time)}</p>
      <p className="mt-1 text-lg font-semibold">{airport}</p>
      <p className="text-deep/75">{city}</p>
      {nextDay && <p className="text-sm font-semibold">{t("next day")}</p>}
    </div>
  );
}

/** The line between the two airports, with a plane that flies to its middle when the card appears. */
function Path({ minutes }: { minutes: number }) {
  return (
    <div className="text-center">
      <div className="relative h-8 text-aegean" aria-hidden="true">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-line" />
        <span className="absolute top-1/2 left-0 size-3 -translate-y-1/2 rounded-full bg-field/60" />
        <span className="absolute top-1/2 right-0 size-3 -translate-y-1/2 rounded-full bg-field/60" />
        <span className="fly-half absolute top-0 left-1/2 -translate-x-1/2 bg-white px-2">
          <Plane className="size-8 rotate-45 fill-current" strokeWidth={1} />
        </span>
      </div>
      <p className="mt-2 text-sm text-deep/75 sm:text-base">
        {formatDuration(minutes)}
        <span className="max-sm:hidden">{t(", direct")}</span>
      </p>
    </div>
  );
}

/** Looks like a paper ticket: the part with the price could be torn off. */
export function FlightCard({ flight, back, city }: { flight: SearchResult; back: string; city: (code: string) => string }) {
  const { code, origin, destination, departure, arrival, availableSeats } = flight;
  return (
    <li className={`appear ${CARD}`}>
      <div className="grid gap-6 p-6 sm:p-8 xl:grid-cols-[auto_1fr] xl:items-center xl:gap-10">
        <div className="flex items-center justify-between gap-4 xl:block xl:border-r xl:border-line xl:py-3 xl:pr-10">
          <p className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <span className="text-aegean">
              <Logo />
            </span>
            Meltemi
          </p>
          <p className="text-deep/75 xl:mt-1">{code}</p>
        </div>
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-4 sm:gap-8">
          <Stop time={departure} airport={origin} city={city(origin)} />
          <Path minutes={flight.durationMinutes} />
          <Stop
            time={arrival}
            airport={destination}
            city={city(destination)}
            nextDay={dayOf(arrival) !== dayOf(departure)}
          />
        </div>
      </div>
      <div className="relative border-t-2 border-dashed border-line p-6 lg:border-t-0 lg:border-l-2">
        {/* The two notches of the ticket */}
        <span className="absolute -top-3 -left-3 size-6 rounded-full bg-foam" aria-hidden="true" />
        <span className="absolute -top-3 -right-3 size-6 rounded-full bg-foam lg:hidden" aria-hidden="true" />
        <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-foam max-lg:hidden" aria-hidden="true" />
        <p className="text-4xl font-bold tracking-tight tabular-nums">{formatPrice(flight.priceCents)}</p>
        <p className="text-deep/75">{t("per seat")}</p>
        <p className={`mb-4 ${availableSeats < 10 ? "font-semibold text-red-700" : "text-deep/75"}`}>
          {seatsText(availableSeats)}
        </p>
        <div className="grid">
          <ButtonLink to={`/flights/${code}/seats${back && `?back=${back}`}`} label={t("Choose a seat on {{flight}}", { flight: code })}>
            {t("Choose a seat")}
            <ArrowRight className="size-5" aria-hidden="true" />
          </ButtonLink>
        </div>
      </div>
    </li>
  );
}

/** The shape of a card while the search is running. */
export function CardSkeleton() {
  const bar = "rounded-lg bg-line";
  return (
    <div className={`${CARD} motion-safe:animate-pulse`} aria-hidden="true">
      <div className="flex items-center justify-between gap-8 p-6 sm:p-8">
        <div className={`${bar} h-20 w-24`} />
        <div className={`${bar} h-2 flex-1`} />
        <div className={`${bar} h-20 w-24`} />
      </div>
      <div className="grid gap-4 border-t-2 border-dashed border-line p-6 lg:border-t-0 lg:border-l-2">
        <div className={`${bar} h-10 w-32`} />
        <div className={`${bar} h-10 w-40`} />
        <div className={`${bar} h-12`} />
      </div>
    </div>
  );
}
