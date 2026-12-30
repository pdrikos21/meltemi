import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";
import { reactivateAccount } from "../api";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { FormMessage } from "../components/FormMessage";
import { FormPage } from "../components/FormPage";
import { showFailure } from "../formErrors";

const schema = z.object({
  passport: z.string().trim().min(1, "Enter your passport."),
  code: z.string().trim().min(1, "Enter the code."),
});

export function Reactivate() {
  const navigate = useNavigate();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { passport: "", code: "" },
  });

  const submit = handleSubmit(async ({ passport, code }) => {
    try {
      await reactivateAccount(passport, code);
      await navigate("/login", { state: { notice: "Your account is open again. Sign in with your old password." } });
    } catch (error) {
      showFailure(error, setError, ["passport", "code"]);
    }
  });

  return (
    <FormPage title="Reactivate account" intro="You need the code that you got when you deactivated it.">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field
          label="Passport"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          registration={register("passport")}
          error={formState.errors.passport}
        />
        <Field
          label="Code"
          hint="12 letters and digits."
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          registration={register("code")}
          error={formState.errors.code}
        />
        <FormMessage>{formState.errors.root?.message}</FormMessage>
        <div className="mt-2 grid">
          <Button type="submit" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? "Opening account..." : "Reactivate account"}
          </Button>
        </div>
      </form>
    </FormPage>
  );
}
