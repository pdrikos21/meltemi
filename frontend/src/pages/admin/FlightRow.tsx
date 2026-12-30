import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { type SubmitEvent, useId, useState } from "react";
import { archiveFlight, changePrice, type Flight } from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { failureMessage } from "../../formErrors";
import { formatDuration, formatPrice, timeOf } from "../../format";
import { t, type Words } from "../../language";
import { priceInCents } from "../../priceRules";
import { showToast } from "../../toasts";
import { Occupancy } from "./Occupancy";

type PanelProps = { flight: Flight; close: () => void };

/** After any change the whole list is read again, so the numbers on the screen are the real ones. */
function useFlightChange<T>(change: (input: T) => Promise<unknown>, done: string, close: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: () => {
      showToast(done);
      close();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["timetable"] }),
  });
}

function PricePanel({ flight, close }: PanelProps) {
  const id = useId();
  const [text, setText] = useState((flight.priceCents / 100).toFixed(2));
  const [problem, setProblem] = useState<string>();
  const save = useFlightChange(
    (cents: number) => changePrice(flight.code, cents),
    t("The new price of {{flight}} was saved.", { flight: flight.code }),
    close,
  );

  function submit(event: SubmitEvent) {
    event.preventDefault();
    const price = priceInCents.safeParse(text);
    setProblem(price.error?.issues[0]?.message);
    if (price.success) save.mutate(price.data);
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 grid gap-3">
      <label htmlFor={id} className="font-medium">
        {t("New price in euros")}
      </label>
      <div className="flex flex-wrap gap-3">
        <input
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-error` : undefined}
          className="h-12 w-32 rounded-xl border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean aria-invalid:border-red-700"
        />
        <Button type="submit" disabled={save.isPending}>
          {t("Save price")}
        </Button>
        <Button secondary onClick={close}>
          {t("Cancel")}
        </Button>
      </div>
      {problem && (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {t(problem as Words)}
        </p>
      )}
      <FormMessage>{save.isError ? failureMessage(save.error) : undefined}</FormMessage>
    </form>
  );
}

function ArchivePanel({ flight, close }: PanelProps) {
  const archive = useFlightChange(
    () => archiveFlight(flight.code),
    t("Flight {{flight}} was archived.", { flight: flight.code }),
    close,
  );
  return (
    <div className="mt-4 grid gap-3">
      <p>
        {t("Passengers will not find {{flight}} any more. You cannot bring it back.", { flight: flight.code })}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button danger onClick={() => archive.mutate(undefined)} disabled={archive.isPending}>
          {t("Archive {{flight}}", { flight: flight.code })}
        </Button>
        <Button secondary onClick={close}>
          {t("Keep flight")}
        </Button>
      </div>
      <FormMessage>{archive.isError ? failureMessage(archive.error) : undefined}</FormMessage>
    </div>
  );
}

export function FlightRow({ flight, route }: { flight: Flight; route: string }) {
  const [open, setOpen] = useState<"price" | "archive" | null>(null);
  const taken = flight.heldSeats + flight.bookedSeats > 0;
  const close = () => setOpen(null);

  return (
    <li className="appear rounded-2xl bg-white p-5 shadow-lg shadow-aegean/10 sm:p-6">
      <div className="grid gap-x-8 gap-y-4 md:grid-cols-[1fr_24rem_auto] md:items-center">
        <div>
          <h3 className="text-xl font-bold tracking-tight">{route}</h3>
          <p className="mt-1 text-deep/75 tabular-nums">
            {t("{{start}} to {{end}}", { start: timeOf(flight.departure), end: timeOf(flight.arrival) })},{" "}
            {formatDuration(flight.durationMinutes)}
          </p>
        </div>
        <div>
          <Occupancy flight={flight} />
          <p className="mt-2 text-sm text-deep/75 tabular-nums">
            {t("{{flight}}: {{free}} free, {{held}} held, {{booked}} booked", {
              flight: flight.code,
              free: flight.availableSeats,
              held: flight.heldSeats,
              booked: flight.bookedSeats,
            })}
          </p>
        </div>
        <p className="text-2xl font-bold tracking-tight tabular-nums md:min-w-28 md:text-right">
          {formatPrice(flight.priceCents)}
        </p>
      </div>
      {taken && !open && (
        <p className="mt-4 flex items-center gap-2 text-sm text-deep/75">
          <LockKeyhole className="size-4" aria-hidden="true" />
          {t("The price is fixed, because passengers already have seats.")}
        </p>
      )}
      {!taken && !open && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button secondary onClick={() => setOpen("price")} aria-label={t("Change price of {{flight}}", { flight: flight.code })}>
            {t("Change price")}
          </Button>
          <Button secondary onClick={() => setOpen("archive")} aria-label={t("Archive {{flight}}", { flight: flight.code })}>
            {t("Archive")}
          </Button>
        </div>
      )}
      {open === "price" && <PricePanel flight={flight} close={close} />}
      {open === "archive" && <ArchivePanel flight={flight} close={close} />}
    </li>
  );
}
