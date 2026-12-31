import { memo, useEffect, useRef, useState } from "react";
import { calm } from "../../motion";
import { boardText, turning } from "./letters";

const TICK_MS = 55;

const Flap = memo(function Flap({ letter }: { letter: string }) {
  return (
    <span className="relative flex h-[calc(var(--flap)*1.6)] w-(--flap) items-center justify-center overflow-hidden rounded-[0.15em] bg-white/8 text-[1.15em] after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-deep/60">
      {/* A new letter is a new flap, so it falls into its place */}
      <span key={letter} className="flap-fall">
        {letter}
      </span>
    </span>
  );
});

type Props = { text: string; places: number; className?: string };

/** One field of a split-flap board. Screen readers do not hear it, so say the same in words beside it. */
export function Flaps({ text, places, className = "" }: Props) {
  const wanted = boardText(text, places);
  const [shown, setShown] = useState(() => (calm() ? wanted : " ".repeat(places)));
  const last = useRef(shown);

  useEffect(() => {
    const from = last.current;
    const show = (next: string) => {
      last.current = next;
      setShown(next);
    };
    if (calm()) {
      show(wanted);
      return;
    }
    if (from === wanted) return;
    let tick = 0;
    const timer = setInterval(() => {
      const next = turning(from, wanted, tick++);
      show(next);
      if (next === wanted) clearInterval(timer);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [wanted]);

  return (
    <span aria-hidden="true" className={`flex gap-px ${className}`}>
      {[...shown].map((letter, place) => (
        <Flap key={place} letter={letter} />
      ))}
    </span>
  );
}
