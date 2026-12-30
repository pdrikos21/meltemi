import { ArrowRight, Clock, X } from "lucide-react";
import { type Hold, type SeatMap, timeLeft } from "../../api";
import { ButtonLink } from "../../components/Button";
import { formatCountdown, formatList, formatPrice } from "../../format";
import { t } from "../../language";
import { LAST_MINUTE, useTime } from "../../time";
import { placeOf } from "./seatPlan";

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
  const total = formatPrice(map.flight.priceCents * holds.length);
  const ending = holds.filter((hold) => timeLeft(hold, map, time) <= LAST_MINUTE).map((hold) => hold.seat);

  return (
    <>
      <div className="flex items-baseline justify-between text-xl font-bold tracking-tight">
        <h2>{t("Your seats")}</h2>
        {/* A phone has no room for a separate line */}
        {next && <span className="tabular-nums lg:hidden">{total}</span>}
      </div>
      {holds.length === 0 ? (
        <p className="mt-1 text-deep/75">{t("Choose an available seat, and it stays yours for 10 minutes.")}</p>
      ) : (
        <ul className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-1">
          {holds.map((hold) => {
            const last = ending.includes(hold.seat);
            return (
              <li
                key={hold.holdId}
                className={`appear flex items-center gap-2 rounded-xl pl-3 ${last ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}
              >
                <span className="font-bold text-deep tabular-nums lg:text-lg">{hold.seat}</span>
                <span className="text-deep/75 capitalize max-lg:hidden">{placeOf(hold.seat)}</span>
                <span className="ml-auto flex items-center gap-1.5 font-semibold">
                  <Clock className="size-4 max-lg:hidden" aria-hidden="true" />
                  <span className="tabular-nums">{formatCountdown(timeLeft(hold, map, time))}</span>
                </span>
                <button
                  type="button"
                  aria-label={t("Release {{seat}}", { seat: hold.seat })}
                  title={t("Release")}
                  disabled={hold.seat === busySeat}
                  onClick={() => onRelease(hold)}
                  className="flex size-11 items-center justify-center rounded-xl text-deep hover:bg-white focus-visible:outline-2 focus-visible:outline-aegean disabled:opacity-60"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {next && (
        <>
          <p className="mt-5 flex items-baseline justify-between border-t border-line pt-4 max-lg:hidden">
            <span>{holds.length === 1 ? t("Total") : t("Total for {{number}} seats", { number: holds.length })}</span>
            <span className="text-3xl font-bold tabular-nums">{total}</span>
          </p>
          {holds.length > 1 && (
            <p className="mt-2 text-sm text-deep/75 lg:mt-1">
              {t("Each seat is paid separately, {{seat}} first.", { seat: next.seat })}
            </p>
          )}
          <div className="mt-3 grid lg:mt-4">
            <ButtonLink to={`/flights/${flightCode}/pay/${next.holdId}`}>
              {t("Pay for {{seat}}", { seat: next.seat })}
              <ArrowRight className="size-5" aria-hidden="true" />
            </ButtonLink>
          </div>
        </>
      )}
      {/* The numbers change too often to be read aloud, so this speaks once */}
      <p role="status" className="sr-only">
        {ending.length > 0 && t("Less than a minute left for {{seats}}.", { seats: formatList(ending) })}
      </p>
    </>
  );
}
