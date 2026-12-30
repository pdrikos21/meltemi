import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate } from "react-router";
import { z } from "zod";
import { useSetAccount } from "../account";
import { type Account, deactivateAccount } from "../api";
import { Button, ButtonLink } from "../components/Button";
import { Field } from "../components/Field";
import { FormMessage } from "../components/FormMessage";
import { FormPage } from "../components/FormPage";
import { Page } from "../components/Page";
import { SecretCode } from "../components/SecretCode";
import { showFailure } from "../formErrors";
import { t, words } from "../language";

const schema = z.object({ password: z.string().min(1, words("Enter your password.")) });

export function Deactivate({ account }: { account: Account | null }) {
  // Lives only in this screen, never in the address or in the storage of the browser
  const [code, setCode] = useState<string | null>(null);
  const setAccount = useSetAccount();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { password: "" },
  });

  if (code) {
    return (
      <Page title={t("Save this code")} intro={t("Your account is closed. This code opens it again, together with your passport.")}>
        <SecretCode code={code} />
        <p className="my-5">{t("We show it only once, and it works only once. Without it, the account stays closed.")}</p>
        <ButtonLink to="/" secondary>
          {t("I saved it")}
        </ButtonLink>
      </Page>
    );
  }
  if (!account) return <Navigate to="/login" replace />;
  if (account.role !== "PASSENGER") return <Navigate to="/account" replace />;

  const submit = handleSubmit(async ({ password }) => {
    try {
      setCode(await deactivateAccount(password));
      setAccount(null);
    } catch (error) {
      showFailure(error, setError, ["password"]);
    }
  });

  return (
    <FormPage title={t("Deactivate account")} intro={t("You will be signed out everywhere. Your booking history is kept.")}>
      <form onSubmit={submit} noValidate className="grid gap-5">
        <p>{t("You will get a code. Only this code, together with your passport, can open the account again.")}</p>
        <Field
          label={t("Password")}
          type="password"
          autoComplete="current-password"
          registration={register("password")}
          error={formState.errors.password}
        />
        <FormMessage>{formState.errors.root?.message}</FormMessage>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" danger disabled={formState.isSubmitting}>
            {formState.isSubmitting ? t("Deactivating...") : t("Deactivate account")}
          </Button>
          <ButtonLink to="/account" secondary>
            {t("Keep account")}
          </ButtonLink>
        </div>
      </form>
    </FormPage>
  );
}
