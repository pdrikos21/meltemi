import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useCity } from "../../airports";
import { answerWasLost, type Checkout, confirmTrip, payForHolds, type TicketRequest } from "../../api";
import { ButtonLink } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { Page, useTitle } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { Steps } from "../../components/Steps";
import { failureMessage } from "../../formErrors";
import { formatList } from "../../format";
import { t } from "../../language";
import { PaymentForm } from "./PaymentForm";
import { TripSummary } from "./TripSummary";
import { allHolds, useCheckout, useEndedSeats } from "./useCheckout";

type Purchase = { tickets: TicketRequest[]; cardNumber: string };

/** Pays for all the seats that the passenger holds, on every flight, in one step. */
export function CheckoutPage({ passengerName }: { passengerName: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const city = useCity();
  const checkout = useCheckout();
  const [ended, forgetEnded] = useEndedSeats(checkout.data && allHolds(checkout.data), checkout.data?.now);
  useTitle(t("Pay for your seats"));

  // Remembers what was already paid, so a second press continues where the first one stopped
  const attempt = useRef<{ purchase: string; paymentId: string; key: string }>(null);
  // The holds disappear as soon as they are booked, but the form must wait for the answer
  const [buying, setBuying] = useState<Checkout>();
  const purchase = useMutation({
    mutationFn: async ({ tickets, cardNumber }: Purchase) => {
      const same = JSON.stringify({ tickets, cardNumber });
      if (attempt.current?.purchase !== same) {
        const paymentId = await payForHolds(tickets.map((ticket) => ticket.holdId), cardNumber);
        attempt.current = { purchase: same, paymentId, key: crypto.randomUUID() };
      }
      const { paymentId, key } = attempt.current;
      return confirmTrip({ paymentId, tickets }, key);
    },
    retry: (count, error) => count < 2 && answerWasLost(error),
    onSuccess: async (tickets) => {
      const { code, tripCode } = tickets[0]!;
      queryClient.setQueryData(["trip", tripCode], tickets);
      for (const ticket of tickets) queryClient.setQueryData(["booking", ticket.code], ticket);
      await navigate(tickets.length === 1 ? `/bookings/${code}` : `/trips/${tripCode}`, {
        replace: true,
        state: { fresh: true },
      });
    },
    onError: (error) => {
      // An unclear answer keeps the payment and the key, a clear refusal needs new ones
      if (answerWasLost(error)) return;
      attempt.current = null;
      setBuying(undefined);
    },
    onSettled: () => {
      queryClient.removeQueries({ queryKey: ["bookings"] });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["checkout"] }),
        queryClient.invalidateQueries({ queryKey: ["seats"] }),
      ]);
    },
  });

  const shown = buying ?? checkout.data;
  if (!shown) {
    return (
      <Page title={t("Pay for your seats")}>
        {checkout.isError ? (
          <Problem error={checkout.error} retry={() => checkout.refetch()} busy={checkout.isFetching} />
        ) : (
          <p>{t("Loading your seats...")}</p>
        )}
      </Page>
    );
  }
  if (shown.flights.length === 0) {
    return (
      <Page title={t("No seat waits for you")}>
        <p role="alert" className="mb-5">
          {purchase.isError
            ? t(failureMessage(purchase.error))
            : t("A seat stays yours for 10 minutes. If you did not get a ticket, nothing was charged.")}
        </p>
        <ButtonLink to="/">{t("Search flights")}</ButtonLink>
      </Page>
    );
  }
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t("Pay for your seats")}</h1>
        <Steps current="Payment" />
      </div>
      {ended.length > 0 && !purchase.isPending && (
        <div className="mt-6">
          <FormMessage>{t("The 10 minutes for {{seats}} have ended.", { seats: formatList(ended) })}</FormMessage>
        </div>
      )}
      <div className="mt-6 grid gap-x-8 gap-y-5 lg:grid-cols-[1fr_24rem]">
        <TripSummary checkout={shown} city={city} />
        <PaymentForm
          passengerName={passengerName}
          checkout={shown}
          city={city}
          busy={purchase.isPending || purchase.isSuccess}
          onPay={(input, onError) => {
            forgetEnded();
            setBuying(shown);
            purchase.mutate(input, { onError });
          }}
        />
      </div>
    </main>
  );
}
