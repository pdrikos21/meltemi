import type { Booking } from "../../api";
import { formatPrice } from "../../format";

/** Written in words, and the colour only repeats them. */
export function BookingState({ booking }: { booking: Booking }) {
  return booking.status === "CONFIRMED" ? (
    <p className="font-semibold text-emerald-800">Confirmed</p>
  ) : (
    <p className="font-semibold text-red-700">Cancelled, {formatPrice(booking.priceCents)} refunded</p>
  );
}
