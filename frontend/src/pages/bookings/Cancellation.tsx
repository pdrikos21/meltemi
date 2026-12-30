import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { answerWasLost, type Booking, cancelBooking } from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { failureMessage } from "../../formErrors";
import { formatPrice } from "../../format";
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
      showToast(`Your booking ${booking.code} was cancelled.`);
      queryClient.setQueryData(["booking", booking.code], cancelled);
      queryClient.removeQueries({ queryKey: ["bookings"] });
      return queryClient.invalidateQueries({ queryKey: ["seats", booking.flightCode] });
    },
  });

  if (!asking) {
    return (
      <div className="mt-8 border-t border-line pt-6">
        <Button secondary onClick={() => setAsking(true)}>
          Cancel booking
        </Button>
      </div>
    );
  }
  return (
    <section aria-label="Cancel booking" className="mt-8 grid gap-4 rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10">
      <p>
        You will lose seat {booking.seat}, and somebody else can take it. {formatPrice(booking.priceCents)} will go
        back to test card {booking.cardLast4}.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button danger onClick={() => cancel.mutate()} disabled={cancel.isPending}>
          {cancel.isPending ? "Cancelling..." : "Yes, cancel it"}
        </Button>
        <Button secondary onClick={() => setAsking(false)} disabled={cancel.isPending}>
          Keep booking
        </Button>
      </div>
      <FormMessage>{cancel.isError ? failureMessage(cancel.error) : undefined}</FormMessage>
    </section>
  );
}
