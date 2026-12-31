import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { type FlightSearch, fetchDays } from "../../api";
import { addDays, formatShortPrice, shortDay } from "../../format";
import { t } from "../../language";
import { searchParams } from "../searchRules";
import { useDay } from "../../world";

const DAYS = 5;

const ARROW =
  "flex min-h-11 items-center justify-center rounded-xl hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean";

/** Five days around the chosen one, each with its lowest price. */
export function DayStrip({ search }: { search: FlightSearch }) {
  const { from, to, date, back } = search;
  const today = useDay()(0);
  // The chosen day stands in the middle, unless that would show days that have passed
  const middle = addDays(date, -2);
  const start = middle < today && date >= today ? today : middle;
  const { data } = useQuery({
    queryKey: ["days", from, to, start],
    queryFn: ({ signal }) => fetchDays(from, to, start, DAYS, signal),
    // While the days move, the prices that we already know stay in place
    placeholderData: (previous, query) =>
      query?.queryKey[1] === from && query.queryKey[2] === to ? previous : undefined,
  });
  // Without prices the days still work, so a failure here is not worth a message
  const prices = new Map(data?.map((day) => [day.date, day.lowestPriceCents]));
  const known = [...prices.values()].filter((price) => price !== null);
  const lowest = known.length > 1 ? Math.min(...known) : null;

  // Nobody returns before leaving
  const linkTo = (day: string) => `/?${searchParams({ from, to, date: day, back: back < day ? "" : back })}`;
  const arrow = (day: string, label: string, icon: ReactNode) =>
    day < today ? (
      <span />
    ) : (
      <Link to={linkTo(day)} aria-label={label} className={ARROW}>
        {icon}
      </Link>
    );

  return (
    <nav
      aria-label={t("Days")}
      className="grid grid-cols-[2rem_1fr_2rem] items-stretch rounded-2xl bg-white p-2 shadow-xl shadow-aegean/15 sm:grid-cols-[4rem_1fr_4rem]"
    >
      {arrow(addDays(date, -1), t("Previous day"), <ChevronLeft className="size-7" aria-hidden="true" />)}
      <ul className="grid grid-cols-5 gap-1 sm:divide-x sm:divide-line">
        {Array.from({ length: DAYS }, (_, index) => addDays(start, index)).map((day) => {
          const { weekday, date: text } = shortDay(day);
          const price = prices.get(day);
          return (
            <li key={day} className="sm:px-1">
              <Link
                to={linkTo(day)}
                aria-current={day === date ? "date" : undefined}
                className="group flex min-h-20 flex-col items-center justify-center rounded-xl text-sm font-medium transition-colors hover:bg-foam focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean aria-[current]:bg-aegean aria-[current]:text-white sm:text-lg"
              >
                <span>{weekday}</span> <span>{text}</span>{" "}
                <span
                  className={`h-6 text-sm sm:text-base ${price != null && price === lowest ? "font-bold text-emerald-700" : "text-deep/75"} group-aria-[current]:text-white`}
                >
                  {price === null && (
                    <>
                      <span aria-hidden="true">-</span>
                      <span className="sr-only">{t("no flights")}</span>
                    </>
                  )}
                  {price != null && formatShortPrice(price)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {arrow(addDays(date, 1), t("Next day"), <ChevronRight className="size-7" aria-hidden="true" />)}
    </nav>
  );
}
