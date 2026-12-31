import { memo } from "react";
import { useCity } from "../../airports";
import type { SimulatedCabin } from "../../api";
import { formatNumber } from "../../format";
import { t } from "../../language";

const SEAT = 8;
const STEP = 10;
const AISLE = 8;
const FULL_ROWS = 36;
const COLOURS: Record<string, string> = { F: "#e4ecfa", H: "#fbbf24", B: "#0a50f0" };

/** Where a seat is when the aircraft lies on its side. The last row has only A, B, E and F. */
export function placeOf(index: number): { x: number; y: number } {
  const inLastRow = index - FULL_ROWS * 6;
  const letter = inLastRow < 0 ? index % 6 : [0, 1, 4, 5][inLastRow]!;
  const row = Math.min(Math.floor(index / 6), FULL_ROWS);
  return { x: row * STEP, y: letter * STEP + (letter > 2 ? AISLE : 0) };
}

const countOf = (seats: string, letter: string) => seats.split(letter).length - 1;

/** One aircraft from above. A seat changes its colour in the moment when somebody holds or buys it. */
export const CabinPicture = memo(function CabinPicture({ cabin }: { cabin: SimulatedCabin }) {
  const city = useCity();
  const booked = countOf(cabin.seats, "B");
  const width = (FULL_ROWS + 1) * STEP - (STEP - SEAT);
  const height = 6 * STEP + AISLE - (STEP - SEAT);
  return (
    <figure className="rounded-2xl bg-white p-4 shadow-lg shadow-aegean/10">
      <figcaption className="mb-3 flex items-baseline justify-between gap-4">
        <span>
          <span className="font-semibold">{city(cabin.destination)}</span>{" "}
          <span className="text-sm text-deep/75 tabular-nums">{cabin.flight}</span>
        </span>
        <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
          {t("{{number}} of {{all}} seats", { number: formatNumber(booked), all: formatNumber(cabin.seats.length) })}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" aria-hidden="true">
        {[...cabin.seats].map((letter, index) => (
          <rect
            // The seats never change their order
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            {...placeOf(index)}
            width={SEAT}
            height={SEAT}
            rx={2}
            fill={COLOURS[letter]}
          />
        ))}
      </svg>
    </figure>
  );
});

/** What the colours mean. */
export function ColourKey() {
  const names: Record<string, string> = { F: t("Free"), H: t("Held"), B: t("Sold") };
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
      {Object.entries(names).map(([letter, name]) => (
        <li key={letter} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-4 rounded border border-field/40"
            style={{ background: COLOURS[letter] }}
          />
          {name}
        </li>
      ))}
    </ul>
  );
}
