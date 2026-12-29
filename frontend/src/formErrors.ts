import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiFailure } from "./api";

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: "The email, username or password is not correct.",
  EMAIL_TAKEN: "An account with this email already exists.",
  USERNAME_TAKEN: "This username is taken.",
  PASSPORT_TAKEN: "An account with this passport already exists.",
  WRONG_PASSWORD: "This is not your current password.",
  SAME_PASSWORD: "Choose a password that is different from the current one.",
  PASSWORD_ALREADY_CHANGED: "The password was just changed from another device. Sign in again.",
  VALIDATION_FAILED: "Check this field.",
  REACTIVATION_FAILED: "The passport or the code is not correct.",
  TOO_MANY_ATTEMPTS: "Too many attempts. Wait 15 minutes, then try again.",
  NOT_SIGNED_IN: "Your session has ended. Sign in again.",
  UNREACHABLE: "Meltemi did not answer. Check your connection and try again.",
};

/** Shows the error next to its field, or above the button when it is not about one. */
export function showFailure<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>, fields: Path<T>[]) {
  const failure = error instanceof ApiFailure ? error : new ApiFailure(0, "UNEXPECTED");
  const message = MESSAGES[failure.code] ?? "Something went wrong. Try again in a moment.";
  const wrong = fields.filter((field) => failure.fields.includes(field));
  if (wrong.length === 0) {
    setError("root", { message });
  }
  wrong.forEach((field, i) => setError(field, { message }, { shouldFocus: i === 0 }));
}
