import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";
import { useSetAccount } from "../account";
import { register as createAccount, signIn } from "../api";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { FormMessage } from "../components/FormMessage";
import { FormPage } from "../components/FormPage";
import { showFailure } from "../formErrors";
import { t, words } from "../language";
import { newPassword, PASSWORD_HINT } from "../passwordRules";
import { fullName, PASSPORT_HINT, passport } from "../personRules";

/** The same rules as RegisterRequest.java. */
const schema = z.object({
  fullName,
  email: z.string().trim().max(254).pipe(z.email(words("Enter an email like name@example.com."))),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, words("Use 3 to 30 letters, digits, dots, dashes or underscores.")),
  passport,
  password: newPassword,
});

export function Register() {
  const setAccount = useSetAccount();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "", username: "", passport: "", password: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (registration) => {
    try {
      await createAccount(registration);
      setAccount(await signIn(registration.email, registration.password));
    } catch (error) {
      showFailure(error, setError, ["fullName", "email", "username", "passport", "password"]);
    }
  });

  return (
    <FormPage title={t("Create account")}>
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field label={t("Full name")} autoComplete="name" registration={register("fullName")} error={errors.fullName} />
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Field
            label={t("Email")}
            type="email"
            autoComplete="email"
            registration={register("email")}
            error={errors.email}
          />
          <Field
            label={t("Username")}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            registration={register("username")}
            error={errors.username}
          />
        </div>
        <Field
          label={t("Passport")}
          hint={t(PASSPORT_HINT)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          registration={register("passport")}
          error={errors.passport}
        />
        <Field
          label={t("Password")}
          type="password"
          hint={t(PASSWORD_HINT)}
          autoComplete="new-password"
          registration={register("password")}
          error={errors.password}
        />
        <FormMessage>{errors.root?.message}</FormMessage>
        <div className="mt-2 grid">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t("Creating account...") : t("Create account")}
          </Button>
        </div>
      </form>
      <p className="mt-6">
        {t("Already have an account?")}{" "}
        <Link to="/login" className="font-medium text-aegean underline underline-offset-4">
          {t("Sign in")}
        </Link>
      </p>
    </FormPage>
  );
}
