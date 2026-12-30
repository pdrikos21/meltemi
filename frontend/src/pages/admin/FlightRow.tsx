import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { type SubmitEvent, useId, useState } from "react";
import { archiveFlight, changePrice, type Flight } from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { failureMessage } from "../../formErrors";
import { formatDuration, formatPrice, timeOf } from "../../format";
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
    `The new price of ${flight.code} was saved.`,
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
        New price in euros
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
          Save price
        </Button>
        <Button secondary onClick={close}>
          Cancel
        </Button>
      </div>
      {problem && (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {problem}
        </p>
      )}
      <FormMessage>{save.isError ? failureMessage(save.error) : undefined}</FormMessage>
    </form>
  );
}

function ArchivePanel({ flight, close }: PanelProps) {
  const archive = useFlightChange(() => archiveFlight(flight.code), `Flight ${flight.code} was archived.`, close);
  return (
    <div className="mt-4 grid gap-3">
      <p>Passengers will not find {flight.code} any more. You cannot bring it back.</p>
      <div className="flex flex-wrap gap-3">
        <Button danger onClick={() => archive.mutate(undefined)} disabled={archive.isPending}>
          Archive {flight.code}
        </Button>
        <Button secondary onClick={close}>
          Keep flight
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
      <div className="grid gap-x-8 gap-y-4 md:grid-cols-[1fr_20rem_auto] md:items-center">
        <div>
          <h3 className="text-xl font-bold tracking-tight">{route}</h3>
          <p className="mt-1 text-deep/75 tabular-nums">
            {timeOf(flight.departure)} to {timeOf(flight.arrival)}, {formatDuration(flight.durationMinutes)}
          </p>
        </div>
        <div>
          <Occupancy flight={flight} />
          <p className="mt-2 text-sm text-deep/75 tabular-nums">
            {flight.code}: {flight.availableSeats} free, {flight.heldSeats} held, {flight.bookedSeats} booked
          </p>
        </div>
        <p className="text-2xl font-bold tracking-tight tabular-nums md:min-w-28 md:text-right">
          {formatPrice(flight.priceCents)}
        </p>
      </div>
      {taken && !open && (
        <p className="mt-4 flex items-center gap-2 text-sm text-deep/75">
          <LockKeyhole className="size-4" aria-hidden="true" />
          The price is fixed, because passengers already have seats.
        </p>
      )}
      {!taken && !open && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button secondary onClick={() => setOpen("price")} aria-label={`Change price of ${flight.code}`}>
            Change price
          </Button>
          <Button secondary onClick={() => setOpen("archive")} aria-label={`Archive ${flight.code}`}>
            Archive
          </Button>
        </div>
      )}
      {open === "price" && <PricePanel flight={flight} close={close} />}
      {open === "archive" && <ArchivePanel flight={flight} close={close} />}
    </li>
  );
}
