import { type KeyboardEvent, useRef, useState } from "react";
import type { Seat, SeatStatus } from "../../api";
import { LEFT_SIDE, placeOf, RIGHT_SIDE, type Row, seatAfterKey, toRows } from "./seatPlan";

/** Every state has its own word and its own look, so nobody depends on colour alone. */
const LOOKS: Record<SeatStatus, { word: string; style: string }> = {
  FREE: { word: "free", style: "border-aegean bg-white text-aegean hover:bg-aegean/10" },
  MINE: { word: "yours", style: "border-aegean bg-aegean font-semibold text-white hover:bg-deep" },
  HELD: { word: "held", style: "cursor-not-allowed border-dashed border-field bg-foam text-deep/75" },
  BOOKED: { word: "sold", style: "cursor-not-allowed border-line bg-line text-deep/75" },
};

const SEAT = "flex h-11 w-full items-center justify-center rounded-md border text-xs tabular-nums";
const ROW =
  "grid grid-cols-[repeat(3,minmax(0,2.75rem))_1.75rem_repeat(3,minmax(0,2.75rem))] items-center justify-center gap-1";
const HEADING = "text-center text-sm text-deep/75 tabular-nums";

const isTaken = (seat: Seat) => seat.status === "HELD" || seat.status === "BOOKED";

export function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {[
        { status: "FREE" as const, text: "Free", sample: "1A" },
        { status: "MINE" as const, text: "Yours", sample: "1A" },
        { status: "HELD" as const, text: "Held by someone else", sample: "Held" },
        { status: "BOOKED" as const, text: "Sold", sample: "Sold" },
      ].map(({ status, text, sample }) => (
        <li key={status} className="flex items-center gap-2">
          <span aria-hidden="true" className="w-9">
            <span className={`${SEAT} ${LOOKS[status].style} pointer-events-none`}>{sample}</span>
          </span>
          {text}
        </li>
      ))}
    </ul>
  );
}

type Props = {
  seats: Seat[];
  /** the seat whose answer we wait for */
  busySeat: string | undefined;
  onChoose: (seat: Seat) => void;
};

/**
 * The cabin from above. Tab enters it once and the arrow keys move inside it,
 * because 220 stops of the Tab key would lock out everyone who uses a keyboard.
 */
export function Cabin({ seats, busySeat, onChoose }: Props) {
  const grid = useRef<HTMLDivElement>(null);
  const [visited, setVisited] = useState<string>();
  const rows = toRows(seats);
  const entrance = visited ?? (seats.find((seat) => !isTaken(seat)) ?? seats[0])?.number;

  function move(event: KeyboardEvent) {
    const next = entrance && seatAfterKey(rows, entrance, event.key);
    if (!next) return;
    // The page must not scroll at the same time
    event.preventDefault();
    grid.current?.querySelector<HTMLElement>(`[data-seat="${next}"]`)?.focus();
  }

  const side = (row: Row, letters: string[]) =>
    letters.map((letter) => {
      const seat = row.seats[letter];
      // The galley stands here
      if (!seat) return <div key={letter} role="gridcell" />;
      const { word, style } = LOOKS[seat.status];
      const busy = seat.number === busySeat;
      return (
        <div key={letter} role="gridcell">
          <button
            type="button"
            data-seat={seat.number}
            aria-label={`${seat.number}, ${placeOf(seat.number)}, ${busy ? "one moment" : word}`}
            // Taken seats stay reachable, so a screen reader can explore the whole cabin
            aria-disabled={isTaken(seat) || undefined}
            aria-pressed={seat.status === "MINE"}
            tabIndex={seat.number === entrance ? 0 : -1}
            onFocus={() => setVisited(seat.number)}
            onClick={() => !isTaken(seat) && onChoose(seat)}
            // The margin keeps a focused seat above the panel at the bottom of a phone
            className={`${SEAT} ${style} ${busy ? "animate-pulse" : ""} scroll-my-72 sm:scroll-my-2 focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-deep`}
          >
            {isTaken(seat) ? <span className="capitalize">{word}</span> : seat.number}
          </button>
        </div>
      );
    });

  const letters = (side: string[]) =>
    side.map((letter) => (
      <div key={letter} role="columnheader" className={HEADING}>
        {letter}
      </div>
    ));

  return (
    <div ref={grid} role="grid" aria-label="Seats, front of the cabin first" onKeyDown={move} className="grid gap-1">
      <div role="row" className={ROW}>
        {letters(LEFT_SIDE)}
        <div role="columnheader" aria-label="Row" />
        {letters(RIGHT_SIDE)}
      </div>
      {rows.map((row) => (
        <div key={row.number} role="row" className={ROW}>
          {side(row, LEFT_SIDE)}
          <div role="rowheader" className={HEADING}>
            {row.number}
          </div>
          {side(row, RIGHT_SIDE)}
        </div>
      ))}
    </div>
  );
}
