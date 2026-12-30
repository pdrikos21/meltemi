import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { createAdmin } from "../../api";
import { Button, ButtonLink } from "../../components/Button";
import { Field } from "../../components/Field";
import { FormMessage } from "../../components/FormMessage";
import { FormPage } from "../../components/FormPage";
import { Page } from "../../components/Page";
import { SecretCode } from "../../components/SecretCode";
import { showFailure } from "../../formErrors";

const schema = z.object({
  fullName: z.string().trim().min(1, "Enter the full name.").max(100, "Use up to 100 characters."),
  email: z.string().trim().max(254).pipe(z.email("Enter an email like name@example.com.")),
});

export function NewAdmin() {
  // Lives only in this screen, never in the address or in the storage of the browser
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ fullName, email }) => {
    try {
      setCreated({ email, password: await createAdmin(fullName, email) });
    } catch (error) {
      showFailure(error, setError, ["fullName", "email"]);
    }
  });

  if (created) {
    return (
      <Page title="Temporary password" intro={`For ${created.email}. We show it only once.`}>
        <SecretCode code={created.password} />
        <p className="my-5">The new administrator must replace it at the first sign-in, before anything else.</p>
        <ButtonLink to="/" secondary>
          I saved it
        </ButtonLink>
      </Page>
    );
  }

  return (
    <FormPage title="Add administrator" intro="Administrators manage flights and add other administrators.">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field label="Full name" autoComplete="off" registration={register("fullName")} error={errors.fullName} />
        <Field
          label="Email"
          type="email"
          autoComplete="off"
          registration={register("email")}
          error={errors.email}
        />
        <FormMessage>{errors.root?.message}</FormMessage>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Adding..." : "Add administrator"}
          </Button>
          <ButtonLink to="/" secondary>
            Cancel
          </ButtonLink>
        </div>
      </form>
    </FormPage>
  );
}
