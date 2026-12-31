import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";
import { useAirports } from "../../airports";
import { ApiFailure, createFlight } from "../../api";
import { AirportOptions } from "../../components/AirportOptions";
import { Button, ButtonLink } from "../../components/Button";
import { Field, SelectField } from "../../components/Field";
import { FormMessage } from "../../components/FormMessage";
import { FormPage } from "../../components/FormPage";
import { Page } from "../../components/Page";
import { Problem } from "../../components/Problem";
import { showFailure } from "../../formErrors";
import { t, words } from "../../language";
import { priceInCents } from "../../priceRules";
import { showToast } from "../../toasts";

const schema = z
  .object({
    origin: z.string().min(1, words("Choose an airport.")),
    destination: z.string().min(1, words("Choose an airport.")),
    departure: z.string().min(1, words("Choose a date and time.")),
    durationMinutes: z
      .string()
      .trim()
      .regex(/^\d{1,4}$/, words("Enter the minutes, like 55."))
      .transform(Number)
      .refine((minutes) => minutes >= 1 && minutes <= 1440, words("Use 1 to 1440 minutes.")),
    priceCents: priceInCents,
  })
  .refine((flight) => flight.origin !== flight.destination, {
    path: ["destination"],
    message: words("Choose a different airport from the origin."),
  });

export function NewFlight() {
  const airports = useAirports();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { control, register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { origin: "", destination: "", departure: "", durationMinutes: "", priceCents: "" },
  });
  const { errors, isSubmitting } = formState;
  // The picture beside the form follows the choice
  const destination = useWatch({ control, name: "destination" });

  const submit = handleSubmit(async (values) => {
    try {
      const flight = await createFlight(values);
      await queryClient.invalidateQueries({ queryKey: ["timetable"] });
      showToast(t("Flight {{flight}} is in the timetable.", { flight: flight.code }));
      await navigate("/admin/flights");
    } catch (error) {
      showFailure(error, setError, ["origin", "destination", "departure", "durationMinutes", "priceCents"]);
      if (error instanceof ApiFailure && error.code === "VALIDATION_FAILED" && error.fields.includes("departure")) {
        // The only rule that this form cannot check by itself
        setError("departure", { message: words("Choose a future time that exists at the origin.") });
      }
    }
  });

  if (airports.isError) {
    return (
      <Page title={t("New flight")}>
        <Problem error={airports.error} retry={() => airports.refetch()} busy={airports.isFetching} />
      </Page>
    );
  }

  const options = <AirportOptions airports={airports.data ?? []} />;

  return (
    <FormPage title={t("New flight")} intro={t("Flights of up to 6 hours get 220 seats, and longer ones get 300.")} airport={destination}>
      <form onSubmit={submit} noValidate className="grid items-start gap-5 sm:grid-cols-2">
        <SelectField label={t("From")} registration={register("origin")} error={errors.origin}>
          <option value="">{t("Choose")}</option>
          {options}
        </SelectField>
        <SelectField label={t("To")} registration={register("destination")} error={errors.destination}>
          <option value="">{t("Choose")}</option>
          {options}
        </SelectField>
        <div className="sm:col-span-2">
          <Field
            label={t("Departure")}
            type="datetime-local"
            hint={t("Local time at the origin.")}
            registration={register("departure")}
            error={errors.departure}
          />
        </div>
        <Field
          label={t("Duration in minutes")}
          inputMode="numeric"
          autoComplete="off"
          registration={register("durationMinutes")}
          error={errors.durationMinutes}
        />
        <Field
          label={t("Price in euros")}
          inputMode="decimal"
          autoComplete="off"
          registration={register("priceCents")}
          error={errors.priceCents}
        />
        <div className="grid gap-5 sm:col-span-2">
          <FormMessage>{errors.root?.message}</FormMessage>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t("Creating flight...") : t("Create flight")}
            </Button>
            <ButtonLink to="/admin/flights" secondary>
              {t("Cancel")}
            </ButtonLink>
          </div>
        </div>
      </form>
    </FormPage>
  );
}
