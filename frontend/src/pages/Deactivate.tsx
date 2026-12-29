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
import { Page } from "../components/Page";
import { showFailure } from "../formErrors";

const schema = z.object({ password: z.string().min(1, "Enter your password.") });

function CodeScreen({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // The browser may refuse; the code is on the screen, so people can still select it
      setCopied(false);
    }
  }

  return (
    <Page title="Save this code" intro="Your account is closed. This code opens it again, together with your passport.">
      <p className="rounded-lg border border-line bg-foam px-4 py-5 text-center font-mono text-2xl font-semibold tracking-widest break-all select-all">
        {code}
      </p>
      <p className="my-5">We show it only once, and it works only once. Without it, the account stays closed.</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={copy}>{copied ? "Copied" : "Copy code"}</Button>
        <ButtonLink to="/" secondary>
          I saved it
        </ButtonLink>
      </div>
    </Page>
  );
}

export function Deactivate({ account }: { account: Account | null }) {
  // Lives only in this screen, never in the address or in the storage of the browser
  const [code, setCode] = useState<string | null>(null);
  const setAccount = useSetAccount();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { password: "" },
  });

  if (code) return <CodeScreen code={code} />;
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
    <Page title="Deactivate account" intro="You will be signed out everywhere. Your booking history is kept.">
      <form onSubmit={submit} noValidate className="grid max-w-md gap-5">
        <p>You will get a code. Only this code, together with your passport, can open the account again.</p>
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          registration={register("password")}
          error={formState.errors.password}
        />
        <FormMessage>{formState.errors.root?.message}</FormMessage>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" danger disabled={formState.isSubmitting}>
            {formState.isSubmitting ? "Deactivating..." : "Deactivate account"}
          </Button>
          <ButtonLink to="/account" secondary>
            Keep account
          </ButtonLink>
        </div>
      </form>
    </Page>
  );
}
