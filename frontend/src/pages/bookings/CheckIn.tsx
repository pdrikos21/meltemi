import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import { answerWasLost, type Booking, checkIn } from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { failureMessage } from "../../formErrors";
import { formatList } from "../../format";
import { t } from "../../language";

const CARD = "appear mb-6 rounded-2xl bg-white px-5 py-4 shadow-lg shadow-aegean/10 print:hidden";

/** Opens the gate for the tickets of one page. A family checks in with one press. */
export function CheckIn({ tickets }: { tickets: Booking[] }) {
  const queryClient = useQueryClient();
  const open = tickets.filter((ticket) => ticket.canCheckIn);
  const ready = tickets.filter((ticket) => ticket.checkedIn && !ticket.boarded && ticket.canCancel);
  const change = useMutation({
    // One after the other. When one of them fails, the others are done and the next press goes on with the rest
    mutationFn: async () => {
      for (const { code } of open) await checkIn(code);
    },
    // Checking in twice is the same as once, so a lost answer can be asked again
    retry: (count, error) => count < 2 && answerWasLost(error),
    onSettled: () =>
      Promise.all(
        [["booking"], ["trip"], ["bookings"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });

  if (open.length > 0) {
    return (
      <section aria-label={t("Check-in")} className={`${CARD} flex flex-wrap items-center gap-x-6 gap-y-3`}>
        <p className="min-w-60 flex-1">
          <span className="block text-lg font-bold">{t("The check-in is open")}</span>
          {t("Without it, the gate does not let anybody through.")}
        </p>
        <Button onClick={() => change.mutate()} disabled={change.isPending}>
          {open.length === 1
            ? t("Check in for seat {{seat}}", { seat: open[0]!.seat })
            : t("Check in {{number}} tickets", { number: open.length })}
        </Button>
        {change.isError && (
          <div className="w-full">
            <FormMessage>{failureMessage(change.error)}</FormMessage>
          </div>
        )}
      </section>
    );
  }
  if (ready.length === 0) return null;
  return (
    <p role="status" className={`${CARD} flex items-center gap-3`}>
      <CircleCheck className="size-6 shrink-0 text-emerald-700" aria-hidden="true" />
      {t("Checked in: {{seats}}. Show the QR code at the gate.", { seats: formatList(ready.map(({ seat }) => seat)) })}
    </p>
  );
}
