import { Ban, Plane } from "lucide-react";
import { Link } from "react-router";
import type { Booking } from "../../api";
import { Logo } from "../../components/Logo";
import { dayOf, formatDay, formatDuration, formatPrice, landingDay, timeOf } from "../../format";
import { t } from "../../language";
import { BookingState } from "./BookingState";
import { checkAddress, QrCode } from "./QrCode";

type StopProps = { airport: string; city: string; time: string; note?: string; end?: boolean };

function Stop({ airport, city, time, note, end }: StopProps) {
  return (
    <div className={end ? "text-right" : ""}>
      <p className="text-4xl font-bold tracking-tight sm:text-6xl">{airport}</p>
      <p className="text-deep/75">{city}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{timeOf(time)}</p>
      {note && <p className="text-sm font-semibold">{note}</p>}
    </div>
  );
}

/** The holes on the line where the ticket could be torn: across on a phone, down on a wide screen. */
function Holes() {
  const hole = "absolute size-7 rounded-full bg-foam print:hidden";
  return (
    <>
      <span aria-hidden="true" className={`${hole} -top-3.5 -left-3.5 lg:top-auto lg:-bottom-3.5`} />
      <span aria-hidden="true" className={`${hole} -top-3.5 -right-3.5 lg:hidden`} />
    </>
  );
}

export function BoardingPass({ booking, city }: { booking: Booking; city: (code: string) => string }) {
  const cancelled = booking.status === "CANCELLED";
  const details = [
    [t("Passenger"), booking.passenger],
    [t("Flight"), booking.flightCode],
    [t("Date"), formatDay(dayOf(booking.departure))],
    [t("Passport"), t("ends in {{digits}}", { digits: booking.passportEnding })],
  ];
  return (
    <article
      aria-label={t("Boarding pass")}
      className="grid rounded-3xl bg-white shadow-xl shadow-aegean/15 [print-color-adjust:exact] lg:grid-cols-[1fr_18rem] print:grid-cols-[1fr_14rem] print:border print:border-line print:shadow-none"
    >
      <div>
        <div
          className={`flex h-20 items-center justify-between gap-4 rounded-t-3xl px-6 text-white sm:px-8 lg:rounded-tr-none print:rounded-tr-none ${cancelled ? "bg-field" : "bg-aegean"}`}
        >
          <p className="flex items-center gap-3 text-2xl font-bold tracking-tight">
            <Logo />
            Meltemi
          </p>
          <p className="text-right leading-tight font-medium">{t("Boarding pass")}</p>
        </div>
        <div className={`p-6 sm:p-8 ${cancelled ? "opacity-60" : ""}`}>
          <div className="flex items-start justify-between gap-4 sm:gap-8">
            <Stop airport={booking.origin} city={city(booking.origin)} time={booking.departure} />
            <div className="mt-3 flex-1 text-center text-sm text-deep/75 sm:text-base">
              <div className="relative h-8 text-aegean" aria-hidden="true">
                <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-field/60" />
                <span className="fly-half absolute top-0 left-1/2 -translate-x-1/2 bg-white px-1.5">
                  <Plane className="size-8 rotate-45 fill-current" strokeWidth={1} />
                </span>
              </div>
              <p className="whitespace-nowrap">{formatDuration(booking.durationMinutes)}</p>
            </div>
            <Stop
              airport={booking.destination}
              city={city(booking.destination)}
              time={booking.arrival}
              note={landingDay(booking.departure, booking.arrival)}
              end
            />
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6">
            {details.map(([name, value]) => (
              <div key={name}>
                <dt className="text-sm text-deep/75">{name}</dt>
                <dd className="font-semibold wrap-anywhere sm:text-lg print:text-base">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-deep/75">
            {t("Paid {{price}} with test card {{card}}", {
              price: formatPrice(booking.priceCents),
              card: booking.cardLast4,
            })}
            . {t("Demo ticket, not valid for travel.")}
          </p>
        </div>
      </div>
      <div className="relative flex flex-col border-t-2 border-dashed border-line lg:border-t-0 lg:border-l-2 print:border-t-0 print:border-l-2">
        <Holes />
        <div
          className={`flex h-20 items-center justify-center gap-3 text-white max-lg:hidden lg:rounded-tr-3xl print:flex print:rounded-tr-3xl ${cancelled ? "bg-field" : "bg-aegean"}`}
        >
          <span className="font-medium">{t("Seat")}</span>
          <span className="text-3xl font-bold">{booking.seat}</span>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="text-2xl font-bold lg:hidden print:hidden" aria-hidden="true">
            {t("Seat {{seat}}", { seat: booking.seat })}
          </p>
          {cancelled ? (
            <Ban className="size-24 text-red-700/70" strokeWidth={1.25} aria-hidden="true" />
          ) : (
            // Also a link, for people who read the ticket on the screen that would have to scan it
            <Link
              to={`/check/${booking.boardingToken}`}
              className="w-48 rounded-xl focus-visible:outline-2 focus-visible:outline-aegean"
            >
              <QrCode text={checkAddress(booking.boardingToken)} label={t("QR code that opens the check of this ticket")} />
            </Link>
          )}
          <div>
            <p className="text-sm text-deep/75">{t("Booking code")}</p>
            <p className="text-3xl font-bold tracking-widest">{booking.code}</p>
          </div>
          <BookingState booking={booking} />
        </div>
      </div>
    </article>
  );
}
