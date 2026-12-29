import { type ComponentProps, useId } from "react";
import type { FieldError, UseFormRegisterReturn } from "react-hook-form";

type Props = ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: FieldError;
  registration: UseFormRegisterReturn;
};

/** A labelled input. Screen readers hear the hint and the error together with the label. */
export function Field({ label, hint, error, registration, ...input }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="mt-1.5 block h-11 w-full rounded-lg border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean aria-invalid:border-red-700"
        {...input}
        {...registration}
      />
      {hint && (
        <p id={hintId} className="mt-1.5 text-sm text-deep/75">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-red-700">
          {error.message}
        </p>
      )}
    </div>
  );
}
