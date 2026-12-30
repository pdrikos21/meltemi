import { ArrowRight, Pencil } from "lucide-react";
import { useState } from "react";
import type { FlightSearch } from "../../api";
import { DestinationArt } from "../../art/DestinationArt";
import { Photo } from "../../art/Photo";
import { formatDay } from "../../format";
import { t } from "../../language";
import { RouteFlight } from "./RouteFlight";

/** The picture of the destination. A new destination fades in over the one before it. */
function Backdrop({ airport }: { airport: string }) {
  const [layers, setLayers] = useState([{ id: 0, airport }]);
  const top = layers.at(-1)!;
  if (top.airport !== airport) setLayers([top, { id: top.id + 1, airport }]);

  return layers.map((layer) => (
    <Photo key={layer.id} name={layer.airport} className={layer.id > 0 ? "cross-fade" : ""}>
      <DestinationArt airport={layer.airport} wide />
    </Photo>
  ));
}

type Props = {
  search: FlightSearch;
  city: (code: string) => string;
  /** true when the passenger already holds a seat on the way there */
  isReturn: boolean;
  searching: boolean;
  editing: boolean;
  onEdit: () => void;
};

export function Banner({ search, city, isReturn, searching, editing, onEdit }: Props) {
  const { from, to, date, back } = search;
  return (
    <section className="relative overflow-hidden bg-deep text-white">
      <Backdrop airport={to} />
      <div className="absolute inset-0 bg-linear-to-r from-deep/85 via-deep/60 to-deep/30 sm:via-deep/35 sm:to-transparent" />
      <div className="relative mx-auto max-w-7xl px-4 pt-10 pb-24 sm:px-6 sm:pt-12">
        {isReturn && <p className="appear mb-2 text-lg font-medium sm:text-xl">{t("Your return flight")}</p>}
        <h1 className="flex flex-wrap items-center gap-x-4 text-4xl font-bold tracking-tight sm:text-6xl">
          {city(from)} <span className="sr-only">{t("to")}</span>{" "}
          <ArrowRight className="size-8 sm:size-12" aria-hidden="true" />
          {city(to)}
        </h1>
        <p className="mt-3 text-xl">{formatDay(date)}</p>
        {back && <p className="text-lg text-white/85">{t("Return: {{day}}", { day: formatDay(back) })}</p>}
        <RouteFlight key={`${from}${to}`} from={from} to={to} searching={searching} />
        <button
          type="button"
          onClick={onEdit}
          aria-expanded={editing}
          className="mt-4 inline-flex min-h-12 items-center gap-3 rounded-xl border border-white bg-deep/30 px-6 font-semibold hover:bg-white hover:text-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Pencil className="size-5" aria-hidden="true" />
          {t("Edit search")}
        </button>
      </div>
    </section>
  );
}
