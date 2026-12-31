import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleX, Clock, type LucideIcon, PlaneTakeoff } from "lucide-react";
import { useParams } from "react-router";
import { useAccount } from "../../account";
import { useCity } from "../../airports";
import { ApiFailure, type CheckResult, checkTicket } from "../../api";
import { ButtonLink } from "../../components/Button";
import { Page } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { DEMO } from "../../demoMode";
import { dayOf, formatDay, timeOf } from "../../format";
import { t, type Words } from "../../language";

const RESULTS: Record<CheckResult, { title: Words; text: Words; icon: LucideIcon; style: string }> = {
  VALID: {
    title: "Valid ticket",
    text: "The passenger is checked in and can board.",
    icon: CircleCheck,
    style: "bg-emerald-100 text-emerald-900",
  },
  NOT_CHECKED_IN: {
    title: "Valid ticket",
    text: "The passenger still has to check in before boarding.",
    icon: Clock,
    style: "bg-amber-50 text-amber-900",
  },
  BOARDED: {
    title: "Used ticket",
    text: "The passenger is on board, so nobody else can use it.",
    icon: PlaneTakeoff,
    style: "bg-foam text-deep",
  },
  GATE_CLOSED: {
    title: "The gate has closed",
    text: "Nobody can board this flight any more.",
    icon: CircleX,
    style: "bg-red-50 text-red-800",
  },
  CANCELLED: {
    title: "Cancelled ticket",
    text: "The seat may belong to somebody else now.",
    icon: CircleX,
    style: "bg-red-50 text-red-800",
  },
  DEPARTED: {
    title: "The flight has departed",
    text: "This ticket was valid until then.",
    icon: Clock,
    style: "bg-amber-50 text-amber-900",
  },
};

/** Opens from the QR code of a ticket, usually on the phone of somebody who has no account. */
export function CheckPage() {
  const { token = "" } = useParams();
  const city = useCity();
  const { data: account } = useAccount();
  const check = useQuery({ queryKey: ["check", token], queryFn: ({ signal }) => checkTicket(token, signal) });

  if (!check.data) {
    return (
      <Page title={t("Ticket check")}>
        {check.isError ? (
          <>
            {DEMO && check.error instanceof ApiFailure && check.error.status === 404 && (
              <p className="mb-3">
                {t("The demo keeps a ticket only in the browser that bought it, so another device does not know it.")}
              </p>
            )}
            <Problem error={check.error} retry={() => check.refetch()} busy={check.isFetching} />
          </>
        ) : (
          <p>{t("Checking the ticket...")}</p>
        )}
      </Page>
    );
  }
  const { result, flightCode, origin, destination, departure, seat, passenger } = check.data;
  const { title, text, icon: Icon, style } = RESULTS[result];
  const details = [
    [t("Passenger"), passenger],
    [t("Seat"), seat],
    [t("Flight"), flightCode],
    [t("Route"), t("{{from}} to {{to}}", { from: city(origin), to: city(destination) })],
    [t("Departure"), `${formatDay(dayOf(departure))}, ${timeOf(departure)}`],
  ];
  return (
    <Page title={t("Ticket check")}>
      <div role="status" className={`flex items-center gap-4 rounded-xl p-5 ${style}`}>
        <Icon className="size-12 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-2xl font-bold">{t(title)}</p>
          <p>{t(text)}</p>
        </div>
      </div>
      <dl className="mt-4 divide-y divide-line">
        {details.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-6 py-3">
            <dt className="text-deep/75">{name}</dt>
            <dd className="text-right font-semibold wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      {account?.role === "ADMIN" && (
        <div className="mt-4">
          <ButtonLink to={`/admin/gate/${flightCode}?ticket=${token}`}>{t("Take it to the gate")}</ButtonLink>
        </div>
      )}
    </Page>
  );
}
