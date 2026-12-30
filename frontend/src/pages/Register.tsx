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
import { newPassword, PASSWORD_HINT } from "../passwordRules";
import { fullName, PASSPORT_HINT, passport } from "../personRules";

/** The same rules as RegisterRequest.java. */
const schema = z.object({
  fullName,
  email: z.string().trim().max(254).pipe(z.email("Enter an email like name@example.com.")),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, "Use 3 to 30 letters, digits, dots, dashes or underscores."),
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
    <FormPage title="Create account">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field label="Full name" autoComplete="name" registration={register("fullName")} error={errors.fullName} />
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            registration={register("email")}
            error={errors.email}
          />
          <Field
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            registration={register("username")}
            error={errors.username}
          />
        </div>
        <Field
          label="Passport"
          hint={PASSPORT_HINT}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          registration={register("passport")}
          error={errors.passport}
        />
        <Field
          label="Password"
          type="password"
          hint={PASSWORD_HINT}
          autoComplete="new-password"
          registration={register("password")}
          error={errors.password}
        />
        <FormMessage>{errors.root?.message}</FormMessage>
        <div className="mt-2 grid">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Create account"}
          </Button>
        </div>
      </form>
      <p className="mt-6">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-aegean underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </FormPage>
  );
}
