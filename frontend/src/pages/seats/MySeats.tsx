import { type Hold, type SeatMap, timeLeft } from "../../api";
import { ButtonLink } from "../../components/Button";
import { formatCountdown } from "../../format";
import { LAST_MINUTE, useTime } from "../../time";

type Props = {
  flightCode: string;
  map: SeatMap;
  busySeat: string | undefined;
  onRelease: (hold: Hold) => void;
};

/** The seats that wait for payment, each with its own time left. */
export function MySeats({ flightCode, map, busySeat, onRelease }: Props) {
  const time = useTime();
  const holds = map.myHolds;
  // Each seat has its own ticket, and the one that ends first is paid first
  const next = holds.toSorted((a, b) => a.expiresAt.localeCompare(b.expiresAt))[0];
  const ending = holds.filter((hold) => timeLeft(hold, map, time) <= LAST_MINUTE).map((hold) => hold.seat);

  return (
    <>
      <h2 className="text-lg font-semibold">Your seats</h2>
      {holds.length === 0 ? (
        <p className="mt-1 text-sm">Choose a free seat, and it stays yours for 10 minutes.</p>
      ) : (
        <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-1">
          {holds.map((hold) => (
            <li
              key={hold.holdId}
              className="flex items-center justify-between rounded-lg border border-line bg-white pl-3 sm:pr-3"
            >
              <span className="font-semibold tabular-nums">{hold.seat}</span>
              <span className={`tabular-nums ${ending.includes(hold.seat) ? "font-semibold text-red-700" : ""}`}>
                {formatCountdown(timeLeft(hold, map, time))}
              </span>
              <button
                type="button"
                aria-label={`Release ${hold.seat}`}
                disabled={hold.seat === busySeat}
                onClick={() => onRelease(hold)}
                className="flex size-11 items-center justify-center text-sm font-medium text-aegean underline underline-offset-4 sm:w-auto focus-visible:outline-2 focus-visible:outline-aegean disabled:opacity-60"
              >
                {/* A phone has room only for the cross */}
                <svg viewBox="0 0 16 16" className="size-4 sm:hidden" aria-hidden="true">
                  <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span className="hidden sm:inline">Release</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <div className="mt-3 grid">
          <ButtonLink to={`/flights/${flightCode}/pay/${next.holdId}`}>{`Pay for ${next.seat}`}</ButtonLink>
        </div>
      )}
      {/* The numbers change too often to be read aloud, so this speaks once */}
      <p role="status" className="sr-only">
        {ending.length > 0 && `Less than a minute left for ${ending.join(" and ")}.`}
      </p>
    </>
  );
}
