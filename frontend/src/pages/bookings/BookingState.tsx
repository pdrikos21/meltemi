import type { Booking } from "../../api";
import { formatPrice } from "../../format";

const PILL = "inline-block rounded-full px-3 py-1 text-sm font-semibold";

/** Written in words, and the colour only repeats them. */
export function BookingState({ booking }: { booking: Booking }) {
  return booking.status === "CONFIRMED" ? (
    <p className={`${PILL} bg-emerald-100 text-emerald-900`}>Confirmed</p>
  ) : (
    <p className={`${PILL} bg-red-50 text-red-700`}>Cancelled, {formatPrice(booking.priceCents)} refunded</p>
  );
}
