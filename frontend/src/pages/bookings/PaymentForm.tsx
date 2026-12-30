import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { FormMessage } from "../../components/FormMessage";
import { showFailure } from "../../formErrors";
import { formatPrice } from "../../format";
import { fullName, PASSPORT_HINT, passport } from "../../personRules";
import { TEST_CARDS, testCard } from "./testCards";

const schema = z.object({ passenger: z.object({ fullName, passport }), cardNumber: testCard });

export type PaymentInput = z.output<typeof schema>;

type Props = {
  passengerName: string;
  priceCents: number;
  busy: boolean;
  onPay: (input: PaymentInput, onError: (error: unknown) => void) => void;
};

export function PaymentForm({ passengerName, priceCents, busy, onPay }: Props) {
  const { register, handleSubmit, setError, setValue, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { passenger: { fullName: passengerName, passport: "" }, cardNumber: "" },
  });
  const { errors } = formState;

  const submit = handleSubmit((input) =>
    onPay(input, (error) =>
      showFailure(error, setError, ["passenger.fullName", "passenger.passport", "cardNumber"]),
    ),
  );

  return (
    <form onSubmit={submit} noValidate className="grid max-w-md gap-8">
      <fieldset className="grid gap-5">
        <legend className="mb-4 text-lg font-semibold">Who is flying?</legend>
        <Field
          label="Full name"
          autoComplete="off"
          registration={register("passenger.fullName")}
          error={errors.passenger?.fullName}
        />
        <Field
          label="Passport"
          hint={PASSPORT_HINT}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          registration={register("passenger.passport")}
          error={errors.passenger?.passport}
        />
      </fieldset>
      <fieldset className="grid gap-5">
        <legend className="mb-1 text-lg font-semibold">Payment</legend>
        <p>No money moves here. Choose a test card, and never type a real one.</p>
        <ul className="grid gap-2">
          {TEST_CARDS.map((card) => (
            <li key={card.number}>
              <button
                type="button"
                onClick={() => setValue("cardNumber", card.number, { shouldValidate: true })}
                className="grid min-h-11 w-full items-center gap-x-4 rounded-lg border border-line px-3 py-1.5 text-left sm:flex sm:justify-between hover:border-aegean hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean"
              >
                <span className="tabular-nums">{card.number}</span>
                <span className="text-sm text-deep/75">{card.result}</span>
              </button>
            </li>
          ))}
        </ul>
        {/* The browser must not offer the saved cards of the person */}
        <Field
          label="Card number"
          inputMode="numeric"
          autoComplete="off"
          maxLength={19}
          registration={register("cardNumber")}
          error={errors.cardNumber}
        />
      </fieldset>
      <FormMessage>{errors.root?.message}</FormMessage>
      <div className="grid sm:block">
        <Button type="submit" disabled={busy}>
          {busy ? "Booking your seat..." : `Pay ${formatPrice(priceCents)}`}
        </Button>
      </div>
    </form>
  );
}
