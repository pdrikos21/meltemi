import { ArrowLeft, ArrowRight, Map as MapIcon } from "lucide-react";
import { type ReactNode, useId, useRef } from "react";
import { Link } from "react-router";
import { HUB } from "../airports";
import { Photo } from "../art/Photo";
import { t, type Words } from "../language";
import { useDay } from "../world";

type Postcard = { code: string; city: Words };

const GREECE: Postcard[] = [
  { code: "SKG", city: "Thessaloniki" },
  { code: "JTR", city: "Santorini" },
  { code: "CFU", city: "Corfu" },
  { code: "CHQ", city: "Chania" },
  { code: "JMK", city: "Mykonos" },
  { code: "RHO", city: "Rhodes" },
  { code: "ZTH", city: "Zakynthos" },
  { code: "ATH", city: "Athens" },
];

const WORLD: Postcard[] = [
  { code: "JFK", city: "New York" },
  { code: "FCO", city: "Rome" },
  { code: "HND", city: "Tokyo" },
  { code: "CDG", city: "Paris" },
  { code: "GIG", city: "Rio de Janeiro" },
  { code: "CAI", city: "Cairo" },
  { code: "MLE", city: "Maldives" },
  { code: "SYD", city: "Sydney" },
];

const ARROW =
  "flex size-12 items-center justify-center rounded-full bg-white text-aegean shadow-md shadow-aegean/10 hover:bg-aegean hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean";

type RowProps = {
  title: string;
  postcards: Postcard[];
  signedIn: boolean;
  /** a link beside the title */
  children?: ReactNode;
};

/** Postcards that start a search for tomorrow. A visitor signs in first and then lands on the same search. */
function Row({ title, postcards, signedIn, children }: RowProps) {
  const id = useId();
  const row = useRef<HTMLUListElement>(null);
  const day = useDay();
  const move = (direction: 1 | -1) =>
    row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="appear-later mt-12" aria-labelledby={id}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-6">
          <h2 id={id} className="text-3xl font-bold tracking-tight">
            {title}
          </h2>
          {children}
        </div>
        <div className="hidden gap-3 sm:flex">
          <button type="button" aria-label={t("Previous destinations")} onClick={() => move(-1)} className={ARROW}>
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
          <button type="button" aria-label={t("More destinations")} onClick={() => move(1)} className={ARROW}>
            <ArrowRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul
        ref={row}
        className="-mx-4 mt-5 flex snap-x scroll-px-4 gap-4 lg:gap-6 overflow-x-auto px-4 pb-4 [scrollbar-width:none] motion-safe:scroll-smooth sm:-mx-6 sm:scroll-px-6 sm:px-6"
      >
        {postcards.map(({ code, city }) => {
          const from = code === HUB ? "SKG" : HUB;
          const search = `/?${new URLSearchParams({ from, to: code, date: day(1) })}`;
          return (
            <li key={code} className="shrink-0 basis-[82%] snap-start sm:basis-[46%] lg:basis-[calc((100%-3rem)/3)]">
              <Link
                to={signedIn ? search : "/login"}
                state={signedIn ? undefined : { from: search }}
                className="group relative block aspect-video overflow-hidden rounded-2xl bg-aegean text-white shadow-lg shadow-aegean/15 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-aegean"
              >
                <Photo name={code} className="transition-transform duration-700 motion-safe:group-hover:scale-105" />
                <span className="absolute inset-0 bg-linear-to-t from-deep/75 via-deep/10 to-transparent" />
                <span className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-4">
                  <span className="text-2xl font-semibold">{t(city)}</span>
                  <ArrowRight
                    className="mb-1 size-6 transition-transform motion-safe:group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Explore({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <Row title={t("Explore Greece")} postcards={GREECE} signedIn={signedIn} />
      <Row title={t("Explore the world")} postcards={WORLD} signedIn={signedIn}>
        <Link
          to={signedIn ? "/map" : "/login"}
          state={signedIn ? undefined : { from: "/map" }}
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-aegean hover:text-deep focus-visible:outline-2 focus-visible:outline-aegean"
        >
          <MapIcon className="size-5" aria-hidden="true" />
          {t("Open the map")}
        </Link>
      </Row>
    </>
  );
}
