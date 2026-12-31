import { ArrowRight, CalendarDays, Clock } from "lucide-react";
import type { ReactNode } from "react";
import type { SearchResult } from "../../api";
import { Photo } from "../../art/Photo";
import { dayOf, formatDay, formatTimes } from "../../format";

type Props = {
  flight: SearchResult;
  city: (code: string) => string;
  /** a picture over the photo of the destination, or nothing */
  children?: ReactNode;
};

/** The flight as the top of a paper ticket. Its holes stand on the line where the ticket could be torn. */
export function FlightSummary({ flight, city, children }: Props) {
  const { origin, destination, departure } = flight;
  return (
    <div className="relative border-b-2 border-dashed border-line pb-6">
      <div className={`relative overflow-hidden rounded-t-2xl transition-[height] duration-500 ${children ? "h-60" : "h-44"}`}>
        <Photo name={destination} />
        {children}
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
        {formatTimes(flight)}
      </p>
      <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-foam" aria-hidden="true" />
      <span className="absolute -right-3 -bottom-3 size-6 rounded-full bg-foam" aria-hidden="true" />
    </div>
  );
}
