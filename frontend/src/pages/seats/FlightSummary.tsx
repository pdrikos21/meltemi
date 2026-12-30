import { ArrowRight, CalendarDays, Clock } from "lucide-react";
import type { SearchResult } from "../../api";
import { DestinationArt } from "../../art/DestinationArt";
import { Photo } from "../../art/Photo";
import { dayOf, formatDay, timeOf } from "../../format";
import { t } from "../../language";

/** The flight as the top of a paper ticket. Its holes stand on the line where the ticket could be torn. */
export function FlightSummary({ flight, city }: { flight: SearchResult; city: (code: string) => string }) {
  const { origin, destination, departure, arrival } = flight;
  return (
    <div className="relative border-b-2 border-dashed border-line pb-6">
      <div className="relative h-44 overflow-hidden rounded-t-2xl">
        <Photo name={destination}>
          <DestinationArt airport={destination} />
        </Photo>
      </div>
      <div className="flex items-center justify-between px-6 pt-5">
        <div>
          <p className="text-4xl font-bold tracking-tight">{origin}</p>
          <p className="text-deep/75">{city(origin)}</p>
        </div>
        <ArrowRight className="size-8 text-field" aria-hidden="true" />
        <div className="text-right">
          <p className="text-4xl font-bold tracking-tight">{destination}</p>
          <p className="text-deep/75">{city(destination)}</p>
        </div>
      </div>
      <p className="mt-5 flex items-center gap-3 px-6">
        <CalendarDays className="size-5" aria-hidden="true" />
        {formatDay(dayOf(departure))}
      </p>
      <p className="mt-2 flex items-center gap-3 px-6 tabular-nums">
        <Clock className="size-5" aria-hidden="true" />
        {t("{{start}} to {{end}}", { start: timeOf(departure), end: timeOf(arrival) })}
      </p>
      <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-foam" aria-hidden="true" />
      <span className="absolute -right-3 -bottom-3 size-6 rounded-full bg-foam" aria-hidden="true" />
    </div>
  );
}
