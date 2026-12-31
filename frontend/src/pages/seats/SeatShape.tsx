import { Check, X } from "lucide-react";
import { useState } from "react";
import type { SeatStatus } from "../../api";
import type { Words } from "../../language";

/** Every state has its own word and its own sign, so nobody depends on colour alone. */
export const LOOKS: Record<SeatStatus, { word: Words; edge: string; cushion: string; text: string }> = {
  FREE: { word: "available", edge: "#7fb0e6", cushion: "#cfe6fc", text: "text-deep/80" },
  MINE: { word: "selected", edge: "#0638ad", cushion: "#0a50f0", text: "text-white" },
  HELD: { word: "held", edge: "#c2690a", cushion: "#fff1d6", text: "text-amber-800" },
  BOOKED: { word: "sold", edge: "#b4bdcb", cushion: "#d9dee7", text: "text-deep/70" },
};

/** One seat from above: a cushion between its two armrests, with the back at the bottom. */
export function SeatShape({ status, label }: { status: SeatStatus; label?: string }) {
  const { edge, cushion, text } = LOOKS[status];
  const held = status === "HELD";
  return (
    <>
      <svg viewBox="0 0 44 44" className="absolute inset-0 size-full" aria-hidden="true">
        {!held && <path fill={edge} d="M2 15a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v18a8 8 0 0 1-8 8H10a8 8 0 0 1-8-8z" />}
        <rect
          x={held ? 4 : 5}
          y="4"
          width={held ? 36 : 34}
          height={held ? 36 : 33}
          rx="8"
          fill={cushion}
          stroke={held ? edge : "none"}
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        {status === "FREE" && <rect x="8" y="6" width="28" height="5" rx="2.5" fill="#fff" opacity="0.7" />}
      </svg>
      <span className={`relative flex flex-col items-center text-[0.6875rem] leading-none font-medium tabular-nums ${text}`}>
        {status === "MINE" && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
        {status === "BOOKED" ? <X className="size-4" strokeWidth={2.5} aria-hidden="true" /> : label}
      </span>
    </>
  );
}

/** A ring that spreads once from a seat when its state changes, so the eye finds what is new among so many seats. */
export function SeatChange({ status }: { status: SeatStatus }) {
  const [last, setLast] = useState(status);
  const [changes, setChanges] = useState(0);
  if (status !== last) {
    setLast(status);
    setChanges(changes + 1);
  }
  // A new key starts the animation again
  return changes > 0 && <span key={changes} aria-hidden="true" className="seat-change" />;
}
