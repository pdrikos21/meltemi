import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { answerWasLost, type Booking, cancelBooking } from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { failureMessage } from "../../formErrors";
import { formatPrice } from "../../format";
import { t } from "../../language";
import { showToast } from "../../toasts";

/** Asks once more before the seat is lost. */
export function Cancellation({ booking }: { booking: Booking }) {
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  // A booking is cancelled once, so every press on this page is the same request
  const [key] = useState(() => crypto.randomUUID());
  const cancel = useMutation({
    mutationFn: () => cancelBooking(booking.code, key),
    retry: (count, error) => count < 2 && answerWasLost(error),
    onSuccess: (cancelled) => {
      showToast(t("Your booking {{code}} was cancelled.", { code: booking.code }));
      queryClient.setQueryData(["booking", booking.code], cancelled);
      queryClient.removeQueries({ queryKey: ["bookings"] });
      queryClient.removeQueries({ queryKey: ["trip", booking.tripCode] });
      return queryClient.invalidateQueries({ queryKey: ["seats", booking.flightCode] });
    },
  });

  if (!asking) {
    return (
      <div className="mt-8 border-t border-line pt-6">
        <Button secondary onClick={() => setAsking(true)}>
          {t("Cancel booking")}
        </Button>
      </div>
    );
  }
  return (
    <section aria-label={t("Cancel booking")} className="mt-8 grid gap-4 rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10">
      <p>
        {t("You will lose seat {{seat}}, and somebody else can take it. {{price}} will go back to test card {{card}}.", {
          seat: booking.seat,
          price: formatPrice(booking.priceCents),
          card: booking.cardLast4,
        })}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button danger onClick={() => cancel.mutate()} disabled={cancel.isPending}>
          {cancel.isPending ? t("Cancelling...") : t("Yes, cancel it")}
        </Button>
        <Button secondary onClick={() => setAsking(false)} disabled={cancel.isPending}>
          {t("Keep booking")}
        </Button>
      </div>
      <FormMessage>{cancel.isError ? failureMessage(cancel.error) : undefined}</FormMessage>
    </section>
  );
}
