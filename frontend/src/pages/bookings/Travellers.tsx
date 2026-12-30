import { useId } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { HeldFlight } from "../../api";
import { Field } from "../../components/Field";
import { t } from "../../language";
import { PASSPORT_HINT } from "../../personRules";
import type { PaymentFields } from "./PaymentForm";
import type { Seating } from "./seating";
import { travellers } from "./seating";

type SeatChoiceProps = {
  held: HeldFlight;
  row: (string | null)[];
  passenger: number;
  city: (code: string) => string;
  onChange: (hold: string | null) => void;
};

/** Which of the held seats of a flight a passenger gets. */
function SeatChoice({ held, row, passenger, city, onChange }: SeatChoiceProps) {
  const id = useId();
  const { flight, holds } = held;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {t("{{from}} to {{to}}", { from: city(flight.origin), to: city(flight.destination) })}
      </label>
      <select
        id={id}
        value={row[passenger] ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
        className="block h-12 w-full rounded-xl border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean"
      >
        {holds.map((hold) => (
          <option key={hold.holdId} value={hold.holdId}>
            {t("Seat {{seat}}", { seat: hold.seat })}
          </option>
        ))}
        {row.includes(null) && <option value="">{t("Not on this flight")}</option>}
      </select>
    </div>
  );
}

type Props = {
  flights: HeldFlight[];
  seating: Seating;
  city: (code: string) => string;
  register: UseFormRegister<PaymentFields>;
  errors: FieldErrors<PaymentFields>["passengers"];
  onSeat: (flight: string, passenger: number, hold: string | null) => void;
};

/** One name and passport for each person, however many flights they take. */
export function Travellers({ flights, seating, city, register, errors, onSeat }: Props) {
  const people = travellers(seating);
  const several = people.length > 1;
  return people.map((passenger, position) => (
    <fieldset key={passenger} className="border-t border-line pt-8 first:border-t-0 first:pt-0">
      <legend className="float-left mb-4 w-full text-2xl font-bold tracking-tight">
        {several ? t("Passenger {{number}}", { number: position + 1 }) : t("Who is flying?")}
      </legend>
      <div className="clear-both grid items-start gap-5 sm:grid-cols-2">
        <Field
          label={t("Full name")}
          autoComplete="off"
          registration={register(`passengers.p${passenger}.fullName`)}
          error={errors?.[`p${passenger}`]?.fullName}
        />
        <Field
          label={t("Passport")}
          hint={position === 0 ? t(PASSPORT_HINT) : undefined}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          registration={register(`passengers.p${passenger}.passport`)}
          error={errors?.[`p${passenger}`]?.passport}
        />
        {/* With one passenger there is nothing to choose */}
        {several &&
          flights.map((held) => (
            <SeatChoice
              key={held.flight.code}
              held={held}
              row={seating[held.flight.code] ?? []}
              passenger={passenger}
              city={city}
              onChange={(hold) => onSeat(held.flight.code, passenger, hold)}
            />
          ))}
      </div>
    </fieldset>
  ));
}
