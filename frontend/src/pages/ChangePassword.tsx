import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";
import { useSetAccount } from "../account";
import { type Account, changePassword } from "../api";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { FormMessage } from "../components/FormMessage";
import { FormPage } from "../components/FormPage";
import { showFailure } from "../formErrors";
import { newPassword, PASSWORD_HINT } from "../passwordRules";
import { showToast } from "../toasts";

const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword,
    repeatPassword: z.string(),
  })
  .refine((form) => form.newPassword === form.repeatPassword, {
    path: ["repeatPassword"],
    message: "The two passwords are different.",
  });

export function ChangePassword({ account }: { account: Account }) {
  const setAccount = useSetAccount();
  const navigate = useNavigate();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", newPassword: "", repeatPassword: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (form) => {
    try {
      setAccount(await changePassword(form.currentPassword, form.newPassword));
      showToast("Your password was changed. Other devices were signed out.");
      await navigate("/");
    } catch (error) {
      showFailure(error, setError, ["currentPassword", "newPassword"]);
    }
  });

  return (
    <FormPage
      title={account.mustChangePassword ? "Choose your own password" : "Change password"}
      intro={
        account.mustChangePassword
          ? "You signed in with a temporary password. Replace it to continue."
          : "Every other device will be signed out."
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-5">
        {/* Hidden, so that password managers know which account the new password is for */}
        <input type="text" autoComplete="username" value={account.email} readOnly hidden />
        <Field
          label={account.mustChangePassword ? "Temporary password" : "Current password"}
          type="password"
          autoComplete="current-password"
          registration={register("currentPassword")}
          error={errors.currentPassword}
        />
        <Field
          label="New password"
          type="password"
          hint={PASSWORD_HINT}
          autoComplete="new-password"
          registration={register("newPassword")}
          error={errors.newPassword}
        />
        <Field
          label="New password again"
          type="password"
          autoComplete="new-password"
          registration={register("repeatPassword")}
          error={errors.repeatPassword}
        />
        <FormMessage>{errors.root?.message}</FormMessage>
        <div className="mt-2 grid">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Changing password..." : "Change password"}
          </Button>
        </div>
      </form>
    </FormPage>
  );
}
