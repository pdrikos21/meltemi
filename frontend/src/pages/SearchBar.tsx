import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftRight, ArrowRight, CalendarDays, CalendarSync, ChevronDown, PlaneLanding, PlaneTakeoff } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { type FieldError, useForm } from "react-hook-form";
import type { Airport, FlightSearch } from "../api";
import { localDay } from "../format";
import { t, type Words } from "../language";
import { searchSchema } from "./searchRules";

const CONTROL =
  "block h-8 w-full cursor-pointer appearance-none bg-transparent text-lg font-semibold text-deep outline-none";

type PartProps = {
  label: string;
  icon: ReactNode;
  error?: FieldError;
  /** a select without the arrow of the browser gets ours */
  arrow?: boolean;
  /** a date needs less room than a city */
  narrow?: boolean;
  children: (control: { id: string; className: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
};

/** One part of the bar: an icon, a small label and the control under it. */
function Part({ label, icon, error, arrow = false, narrow = false, children }: PartProps) {
  const id = useId();
  return (
    <div className={`min-w-0 ${narrow ? "flex-1" : "flex-[1.3]"}`}>
      <div
        className={`flex items-center gap-3 rounded-xl px-3 py-2 focus-within:outline-2 focus-within:outline-aegean hover:bg-foam ${error ? "outline-2 outline-red-700" : ""}`}
      >
        <span className={`text-deep/75 ${narrow ? "xl:hidden 2xl:block" : ""}`}>{icon}</span>
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="block text-sm text-deep/75">
            {label}
          </label>
          {children({
            id,
            className: CONTROL,
            "aria-invalid": error ? true : undefined,
            "aria-describedby": error ? `${id}-error` : undefined,
          })}
        </div>
        {arrow && <ChevronDown className="pointer-events-none size-5 shrink-0" aria-hidden="true" />}
      </div>
      {error && (
        <p id={`${id}-error`} className="px-3 pt-1 text-sm text-red-700">
          {error.message && t(error.message as Words)}
        </p>
      )}
    </div>
  );
}

type Props = {
  airports: Airport[];
  /** the search in the address, which the form follows */
  values: FlightSearch;
  onSearch: (search: FlightSearch) => void;
};

export function SearchBar({ airports, values, onSearch }: Props) {
  const { register, handleSubmit, getValues, setValue, watch, formState } = useForm({
    resolver: zodResolver(searchSchema),
    values,
  });
  const { errors } = formState;
  const [turns, setTurns] = useState(0);

  function swap() {
    const { from, to } = getValues();
    setValue("from", to, { shouldValidate: formState.isSubmitted });
    setValue("to", from, { shouldValidate: formState.isSubmitted });
    setTurns(turns + 1);
  }

  const options = airports.map((airport) => (
    <option key={airport.code} value={airport.code}>
      {airport.city} ({airport.code})
    </option>
  ));

  return (
    <form
      onSubmit={handleSubmit(onSearch)}
      noValidate
      className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-xl shadow-aegean/15 md:p-5 xl:flex-row xl:gap-2"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:gap-2 xl:flex-[2.6]">
        <Part label={t("From")} icon={<PlaneTakeoff className="size-7" aria-hidden="true" />} error={errors.from} arrow>
          {(control) => (
            <select {...control} {...register("from")}>
              <option value="">{t("Choose")}</option>
              {options}
            </select>
          )}
        </Part>
        <button
          type="button"
          aria-label={t("Swap the airports")}
          onClick={swap}
          className="flex size-12 shrink-0 items-center justify-center self-center rounded-full bg-foam text-aegean hover:bg-aegean hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean md:mt-2 md:self-start"
        >
          <ArrowLeftRight
            className="size-5 max-md:rotate-90 motion-safe:transition-transform motion-safe:duration-300"
            style={{ transform: `rotate(${turns * 180}deg)` }}
            aria-hidden="true"
          />
        </button>
        <Part label={t("To")} icon={<PlaneLanding className="size-7" aria-hidden="true" />} error={errors.to} arrow>
          {(control) => (
            <select {...control} {...register("to")}>
              <option value="">{t("Choose")}</option>
              {options}
            </select>
          )}
        </Part>
      </div>
      <div className="hidden w-px self-stretch bg-line xl:block" />
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:gap-2 xl:flex-[2.2]">
        <Part
          label={t("Departure")}
          icon={<CalendarDays className="size-7" aria-hidden="true" />}
          error={errors.date}
          narrow
        >
          {(control) => <input type="date" min={localDay(0)} {...control} {...register("date")} />}
        </Part>
        <Part
          label={t("Return, if any")}
          icon={<CalendarSync className="size-7" aria-hidden="true" />}
          error={errors.back}
          narrow
        >
          {(control) => <input type="date" min={watch("date")} {...control} {...register("back")} />}
        </Part>
        <button
          type="submit"
          className="group flex min-h-14 items-center justify-center gap-3 rounded-xl bg-aegean px-6 text-lg font-semibold text-white hover:bg-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean md:mt-1"
        >
          {t("Search flights")}
          <ArrowRight className="size-5 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
