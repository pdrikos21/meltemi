import { zodResolver } from "@hookform/resolvers/zod";
import { LockKeyhole } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { FormMessage } from "../../components/FormMessage";
import { showFailure } from "../../formErrors";
import { formatPrice } from "../../format";
import { t } from "../../language";
import { fullName, PASSPORT_HINT, passport } from "../../personRules";
import { CardPicture } from "./CardPicture";
import { sameCard, TEST_CARDS, testCard } from "./testCards";

const schema = z.object({ passenger: z.object({ fullName, passport }), cardNumber: testCard });

export type PaymentInput = z.output<typeof schema>;

type Props = {
  passengerName: string;
  priceCents: number;
  busy: boolean;
  onPay: (input: PaymentInput, onError: (error: unknown) => void) => void;
};

export function PaymentForm({ passengerName, priceCents, busy, onPay }: Props) {
  const { control, register, handleSubmit, setError, setValue, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { passenger: { fullName: passengerName, passport: "" }, cardNumber: "" },
  });
  const { errors } = formState;

  const submit = handleSubmit((input) =>
    onPay(input, (error) =>
      showFailure(error, setError, ["passenger.fullName", "passenger.passport", "cardNumber"]),
    ),
  );

  const chosen = useWatch({ control, name: "cardNumber" });

  return (
    <form onSubmit={submit} noValidate className="appear grid gap-10 rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10 sm:p-8 lg:col-start-1 lg:row-start-1">
      <fieldset>
        <legend className="mb-4 text-2xl font-bold tracking-tight">{t("Who is flying?")}</legend>
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Field
            label={t("Full name")}
            autoComplete="off"
            registration={register("passenger.fullName")}
            error={errors.passenger?.fullName}
          />
          <Field
            label={t("Passport")}
            hint={t(PASSPORT_HINT)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            registration={register("passenger.passport")}
            error={errors.passenger?.passport}
          />
        </div>
      </fieldset>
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
          {busy ? t("Booking your seat...") : t("Pay {{price}}", { price: formatPrice(priceCents) })}
        </Button>
      </div>
    </form>
  );
}
