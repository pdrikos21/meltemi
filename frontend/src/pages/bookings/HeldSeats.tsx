import { ArrowRight, Clock } from "lucide-react";
import { Link, useLocation } from "react-router";
import { type Checkout, timeLeft } from "../../api";
import { formatCountdown } from "../../format";
import { t } from "../../language";
import { LAST_MINUTE, useTime } from "../../time";
import { allHolds, firstToEnd, useCheckout } from "./useCheckout";

function Reminder({ checkout }: { checkout: Checkout }) {
  const time = useTime();
  const holds = allHolds(checkout);
  const next = firstToEnd(holds);
  if (!next) return null;
  const left = timeLeft(next, checkout, time);
  return (
    <Link
      to="/checkout"
      className="appear fixed inset-x-0 bottom-4 z-30 mx-auto flex min-h-14 w-fit items-center gap-3 rounded-full bg-deep py-2 pr-5 pl-4 font-semibold text-white shadow-xl shadow-deep/30 hover:bg-aegean focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-aegean sm:bottom-6 print:hidden"
    >
      <span
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 tabular-nums ${left <= LAST_MINUTE ? "bg-red-600" : "bg-white/15"}`}
      >
        <Clock className="size-4" aria-hidden="true" />
        {formatCountdown(left)}
      </span>{" "}
      {holds.length === 1 ? t("1 seat waits for you") : t("{{number}} seats wait for you", { number: holds.length })}
      <ArrowRight className="size-5" aria-hidden="true" />
    </Link>
  );
}

/** Follows a passenger who holds seats through the app, so nobody forgets to pay. */
export function HeldSeats() {
  const { pathname } = useLocation();
  const { data } = useCheckout();
  // These screens show the same seats in their own place
  if (!data || pathname === "/checkout" || pathname.startsWith("/flights/")) return null;
  return <Reminder checkout={data} />;
}
