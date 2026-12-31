import { useMutation } from "@tanstack/react-query";
import { Plane, SlidersHorizontal } from "lucide-react";
import { useSetAccount } from "../account";
import { signIn } from "../api";
import { Button } from "../components/Button";
import { FormMessage } from "../components/FormMessage";
import { failureMessage } from "../formErrors";
import { t } from "../language";
import { ADMINISTRATOR, PASSENGER, PASSWORD } from "./people";

/** Lets a visitor in with one press. The usual form below it works too, also with an account of one's own. */
export function DemoEntrance() {
  const setAccount = useSetAccount();
  const enter = useMutation({
    mutationFn: (login: string) => signIn(login, PASSWORD),
    onSuccess: setAccount,
  });
  return (
    <section aria-label={t("Look around without an account")} className="mb-8 rounded-2xl bg-foam p-5">
      <h2 className="text-lg font-bold">{t("Look around without an account")}</h2>
      <div className="mt-4 grid gap-3">
        <Button disabled={enter.isPending} onClick={() => enter.mutate(PASSENGER)}>
          <Plane className="size-5" aria-hidden="true" />
          {t("Enter as a passenger")}
        </Button>
        <Button secondary disabled={enter.isPending} onClick={() => enter.mutate(ADMINISTRATOR)}>
          <SlidersHorizontal className="size-5" aria-hidden="true" />
          {t("Enter as an administrator")}
        </Button>
      </div>
      <FormMessage>{enter.isError ? t(failureMessage(enter.error)) : undefined}</FormMessage>
      <p className="mt-4 text-sm text-deep/75">
        {t("Both have the password {{password}}. If you create an account, invent the name, the passport and the password.", {
          password: PASSWORD,
        })}
      </p>
    </section>
  );
}
