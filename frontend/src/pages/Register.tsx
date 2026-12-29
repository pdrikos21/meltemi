import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";
import { useSetAccount } from "../account";
import { register as createAccount, signIn } from "../api";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { FormMessage } from "../components/FormMessage";
import { Page } from "../components/Page";
import { showFailure } from "../formErrors";
import { newPassword, PASSWORD_HINT } from "../passwordRules";

/** The same rules as RegisterRequest.java. */
const schema = z.object({
  fullName: z.string().trim().min(1, "Enter your full name.").max(100, "Use up to 100 characters."),
  email: z.string().trim().max(254).pipe(z.email("Enter an email like name@example.com.")),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, "Use 3 to 30 letters, digits, dots, dashes or underscores."),
  passport: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}[0-9]{7}$/, "Use two Latin letters and seven digits, like AB1234567."),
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
    <Page title="Create account">
      <form onSubmit={submit} noValidate className="grid max-w-md gap-5">
        <Field label="Full name" autoComplete="name" registration={register("fullName")} error={errors.fullName} />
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
        <Field
          label="Passport"
          hint="This is a demo. Use a made-up number, like AB1234567."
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
        <div>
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
    </Page>
  );
}
