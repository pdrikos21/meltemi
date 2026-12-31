import { Fragment, type KeyboardEvent, useRef, useState } from "react";
import type { Seat } from "../../api";
import { formatShortPrice } from "../../format";
import { t } from "../../language";
import { Exits } from "./Aircraft";
import { LOOKS, SeatChange, SeatShape } from "./SeatShape";
import { layoutOf, placeOf, type Row, seatAfterKey, SINGLE_AISLE, toRows } from "./seatPlan";

const ROW = "grid items-center justify-center";
const ONE_AISLE = "grid-cols-[repeat(3,minmax(0,2.75rem))_1.75rem_repeat(3,minmax(0,2.75rem))] gap-1";
const TWO_AISLES =
  "grid-cols-[repeat(2,minmax(0,2.75rem))_1.25rem_repeat(4,minmax(0,2.75rem))_1.25rem_repeat(2,minmax(0,2.75rem))] gap-0.5 sm:gap-1 sm:grid-cols-[repeat(2,minmax(0,2.75rem))_1.75rem_repeat(4,minmax(0,2.75rem))_1.75rem_repeat(2,minmax(0,2.75rem))]";
const HEADING = "text-center text-sm font-medium text-deep/75 tabular-nums";

const isTaken = (seat: Seat) => seat.status === "HELD" || seat.status === "BOOKED";

/** Whether the seats change by themselves at this moment. */
export function LiveSign({ live }: { live: boolean }) {
  return (
    <p className="flex items-center gap-2.5 text-sm font-medium">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${live ? "live-dot bg-emerald-600" : "bg-field"}`} />
      {live ? t("Live: seats change as other passengers choose") : t("Seats refresh every few seconds")}
    </p>
  );
}

export function Legend() {
  return (
    <ul className="grid grid-cols-4 rounded-2xl bg-white py-3 text-sm shadow-lg shadow-aegean/10 sm:divide-x sm:divide-line sm:text-base">
      {(["FREE", "MINE", "HELD", "BOOKED"] as const).map((status) => (
        <li key={status} className="flex flex-col items-center justify-center gap-1 sm:flex-row sm:gap-3">
          <span aria-hidden="true" className="relative flex size-10 items-center justify-center">
            <SeatShape status={status} />
          </span>
          <span className="capitalize">{t(LOOKS[status].word)}</span>
        </li>
      ))}
    </ul>
  );
}

type Props = {
  seats: Seat[];
  priceCents: number;
  /** the seat whose answer we wait for */
  busySeat: string | undefined;
  onChoose: (seat: Seat) => void;
};

/**
 * The cabin from above. Tab enters it once and the arrow keys move inside it,
 * because hundreds of stops of the Tab key would lock out everyone who uses a keyboard.
 */
export function Cabin({ seats, priceCents, busySeat, onChoose }: Props) {
  const grid = useRef<HTMLDivElement>(null);
  const [visited, setVisited] = useState<string>();
  const rows = toRows(seats);
  const layout = layoutOf(seats);
  const row = `${ROW} ${layout === SINGLE_AISLE ? ONE_AISLE : TWO_AISLES}`;
  const entrance = visited ?? (seats.find((seat) => !isTaken(seat)) ?? seats[0])?.number;

  function move(event: KeyboardEvent) {
    const next = entrance && seatAfterKey(rows, entrance, event.key);
    if (!next) return;
    // The page must not scroll at the same time
    event.preventDefault();
    grid.current?.querySelector<HTMLElement>(`[data-seat="${next}"]`)?.focus();
  }

  const block = (row: Row, letters: string[]) =>
    letters.map((letter) => {
      const seat = row.seats[letter];
      // The galley stands here
      if (!seat) return <div key={letter} role="gridcell" />;
      const busy = seat.number === busySeat;
      const place = placeOf(seat.number);
      const word = busy ? t("one moment") : t(LOOKS[seat.status].word);
      return (
        <div key={letter} role="gridcell">
          <button
            type="button"
            data-seat={seat.number}
            aria-label={`${seat.number}, ${place}, ${word}`}
            data-tip={`${seat.number}, ${place}, ${seat.status === "FREE" ? formatShortPrice(priceCents) : word}`}
            // Taken seats stay reachable, so a screen reader can explore the whole cabin
            aria-disabled={isTaken(seat) || undefined}
            aria-pressed={seat.status === "MINE"}
            tabIndex={seat.number === entrance ? 0 : -1}
            onFocus={() => setVisited(seat.number)}
            onClick={() => !isTaken(seat) && onChoose(seat)}
            // The margin keeps a focused seat above the panel at the bottom of a phone
            className={`seat-tip relative flex h-11 w-full items-center justify-center rounded-lg transition-transform ${isTaken(seat) ? "cursor-not-allowed" : "motion-safe:hover:scale-115"} ${busy ? "animate-pulse" : ""} scroll-my-72 hover:z-10 focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-deep lg:scroll-my-16`}
          >
            <SeatShape status={seat.status} label={seat.number} />
            <SeatChange status={seat.status} />
          </button>
        </div>
      );
    });

  return (
    <div ref={grid} role="grid" aria-label={t("Seats, front of the cabin first")} onKeyDown={move} className="grid gap-1">
      <div role="row" className={row}>
        {layout.blocks.map((letters, index) => (
          <Fragment key={letters[0]}>
            {index === 1 && <div role="columnheader" aria-label={t("Row")} />}
            {index > 1 && <div aria-hidden="true" />}
            {letters.map((letter) => (
              <div key={letter} role="columnheader" className={HEADING}>
                {letter}
              </div>
            ))}
          </Fragment>
        ))}
      </div>
      {rows.map((one) => (
        <Fragment key={one.number}>
          {layout.exits.includes(one.number) && <Exits />}
          <div role="row" className={row}>
            {layout.blocks.map((letters, index) => (
              <Fragment key={letters[0]}>
                {/* The number stands in every aisle, and a screen reader hears it once */}
                {index === 1 && (
                  <div role="rowheader" className={HEADING}>
                    {one.number}
                  </div>
                )}
                {index > 1 && (
                  <div aria-hidden="true" className={HEADING}>
                    {one.number}
                  </div>
                )}
                {block(one, letters)}
              </Fragment>
            ))}
          </div>
        </Fragment>
      ))}
    </div>
  );
}
