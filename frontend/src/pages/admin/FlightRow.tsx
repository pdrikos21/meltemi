import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type SubmitEvent, useId, useState } from "react";
import { archiveFlight, changePrice, type Flight } from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { failureMessage } from "../../formErrors";
import { formatDuration, formatPrice, timeOf } from "../../format";
import { priceInCents } from "../../priceRules";

type PanelProps = { flight: Flight; close: () => void };

/** After any change the whole list is read again, so the numbers on the screen are the real ones. */
function useFlightChange<T>(change: (input: T) => Promise<unknown>, close: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: close,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["timetable"] }),
  });
}

function PricePanel({ flight, close }: PanelProps) {
  const id = useId();
  const [text, setText] = useState((flight.priceCents / 100).toFixed(2));
  const [problem, setProblem] = useState<string>();
  const save = useFlightChange((cents: number) => changePrice(flight.code, cents), close);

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
          className="h-11 w-32 rounded-lg border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean aria-invalid:border-red-700"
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
  const archive = useFlightChange(() => archiveFlight(flight.code), close);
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
    <li className="py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="font-semibold">{route}</h3>
        <p className="font-semibold tabular-nums">{formatPrice(flight.priceCents)}</p>
      </div>
      <p className="mt-1 tabular-nums">
        {timeOf(flight.departure)} to {timeOf(flight.arrival)}, {formatDuration(flight.durationMinutes)}
      </p>
      <p className="mt-1 text-sm text-deep/75 tabular-nums">
        {flight.code}: {flight.availableSeats} free, {flight.heldSeats} held, {flight.bookedSeats} booked
      </p>
      {taken && !open && <p className="mt-3 text-sm">The price is fixed, because passengers already have seats.</p>}
      {!taken && !open && (
        <div className="mt-3 flex flex-wrap gap-3">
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
