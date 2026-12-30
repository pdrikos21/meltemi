import { zodResolver } from "@hookform/resolvers/zod";
import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import type { Checkout, TicketRequest } from "../../api";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { FormMessage } from "../../components/FormMessage";
import { showFailure } from "../../formErrors";
import { formatPrice } from "../../format";
import { t } from "../../language";
import { fullName, passport } from "../../personRules";
import { CardPicture } from "./CardPicture";
import { changePlaces, seatingFor, travellers } from "./seating";
import { sameCard, TEST_CARDS, testCard } from "./testCards";
import { Travellers } from "./Travellers";
import { totalOf } from "./TripSummary";

/** The passengers have names like p0, because one of them can leave when a seat ends and the others must stay. */
const schema = z.object({
  passengers: z.record(z.string(), z.object({ fullName, passport })),
  cardNumber: testCard,
});

export type PaymentFields = z.input<typeof schema>;

type Props = {
  passengerName: string;
  checkout: Checkout;
  city: (code: string) => string;
  busy: boolean;
  onPay: (
    purchase: { tickets: TicketRequest[]; cardNumber: string },
    onError: (error: unknown) => void,
  ) => void;
};

export function PaymentForm({ passengerName, checkout, city, busy, onPay }: Props) {
  const { flights } = checkout;
  const { control, register, handleSubmit, setError, setValue, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { passengers: { p0: { fullName: passengerName, passport: "" } }, cardNumber: "" } as PaymentFields,
    // Whoever loses the last seat also leaves the form
    shouldUnregister: true,
  });
  const { errors } = formState;
  const [seating, setSeating] = useState(() => seatingFor(flights, {}));
  const current = seatingFor(flights, seating);
  if (JSON.stringify(current) !== JSON.stringify(seating)) setSeating(current);

  const submit = handleSubmit(({ passengers, cardNumber }) => {
    const tickets = flights.flatMap(({ flight }) =>
      travellers(current).flatMap((person) => {
        const holdId = current[flight.code]?.[person];
        const passenger = passengers[`p${person}`];
        return holdId && passenger ? [{ holdId, passenger }] : [];
      }),
    );
    onPay({ tickets, cardNumber }, (error) => showFailure(error, setError, ["cardNumber"]));
  });

  const chosen = useWatch({ control, name: "cardNumber" }) ?? "";

  return (
    <form
      onSubmit={submit}
      noValidate
      className="appear grid gap-10 self-start rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10 sm:p-8 lg:col-start-1 lg:row-start-1"
    >
      <div className="grid gap-8">
        <Travellers
          flights={flights}
          seating={current}
          city={city}
          register={register}
          errors={errors.passengers}
          onSeat={(flight, passenger, hold) => setSeating(changePlaces(current, flight, passenger, hold))}
        />
      </div>
      <fieldset>
        <legend className="mb-1 text-2xl font-bold tracking-tight">{t("Payment")}</legend>
        <p className="text-deep/75">{t("No money moves here. Choose a test card, and never type a real one.")}</p>
        <div className="mt-5 grid items-start gap-6 sm:grid-cols-2">
          <ul className="grid gap-3">
            {TEST_CARDS.map((card) => (
              <li key={card.number}>
                <button
                  type="button"
                  aria-pressed={sameCard(card.number, chosen)}
                  onClick={() => setValue("cardNumber", card.number, { shouldValidate: true })}
                  className="grid min-h-16 w-full rounded-xl border border-line px-4 py-2.5 text-left transition-colors hover:border-aegean hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean aria-pressed:border-aegean aria-pressed:bg-foam aria-pressed:ring-1 aria-pressed:ring-aegean"
                >
                  <span className="font-semibold tabular-nums">{card.number}</span>
                  <span className="text-sm text-deep/75">{t(card.result)}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="grid gap-5">
            <CardPicture number={chosen} />
            {/* The browser must not offer the saved cards of the person */}
            <Field
              label={t("Card number")}
              inputMode="numeric"
              autoComplete="off"
              maxLength={19}
              registration={register("cardNumber")}
              error={errors.cardNumber}
            />
          </div>
        </div>
      </fieldset>
      <div className="grid gap-4">
        <FormMessage>{errors.root?.message}</FormMessage>
        <Button type="submit" disabled={busy}>
          <LockKeyhole className="size-5" aria-hidden="true" />
          {busy ? t("Booking your seats...") : t("Pay {{price}}", { price: formatPrice(totalOf(checkout)) })}
        </Button>
      </div>
    </form>
  );
}
