import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useLocation } from "react-router";
import { z } from "zod";
import { useSetAccount } from "../account";
import { signIn } from "../api";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { FormMessage } from "../components/FormMessage";
import { FormPage } from "../components/FormPage";
import { Notice } from "../components/Notice";
import { showFailure } from "../formErrors";

const schema = z.object({
  login: z.string().trim().min(1, "Enter your email or username."),
  password: z.string().min(1, "Enter your password."),
});

export function SignIn() {
  const setAccount = useSetAccount();
  const { state } = useLocation();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { login: "", password: "" },
  });

  // The new account makes the route send the person to the right screen
  const submit = handleSubmit(async ({ login, password }) => {
    try {
      setAccount(await signIn(login, password));
    } catch (error) {
      showFailure(error, setError, ["login", "password"]);
    }
  });

  return (
    <FormPage title="Sign in">
      <Notice />
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field
          label="Email or username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          registration={register("login")}
          error={formState.errors.login}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          registration={register("password")}
          error={formState.errors.password}
        />
        <FormMessage>{formState.errors.root?.message}</FormMessage>
        <div className="mt-2 grid">
          <Button type="submit" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </div>
      </form>
      <p className="mt-6">
        New to Meltemi?{" "}
        <Link to="/register" state={state} className="font-medium text-aegean underline underline-offset-4">
          Create account
        </Link>
      </p>
      <p className="mt-3">
        Account deactivated?{" "}
        <Link to="/reactivate" className="font-medium text-aegean underline underline-offset-4">
          Reactivate it
        </Link>
      </p>
    </FormPage>
  );
}
