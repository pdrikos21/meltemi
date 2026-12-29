import { type ComponentProps, type ReactNode, useId } from "react";
import type { FieldError, UseFormRegisterReturn } from "react-hook-form";

type Common = {
  label: string;
  hint?: string;
  error?: FieldError;
  registration: UseFormRegisterReturn;
};

const CONTROL =
  "mt-1.5 block h-11 w-full rounded-lg border border-field bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-aegean aria-invalid:border-red-700";

/** The label, the hint and the error around a control. Screen readers hear all three together. */
function useFrame({ label, hint, error }: Common) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const control = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined,
    className: CONTROL,
  };
  const frame = (children: ReactNode) => (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {children}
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
  return { control, frame };
}

export function Field(props: ComponentProps<"input"> & Common) {
  const { label: _label, hint: _hint, error: _error, registration, ...input } = props;
  const { control, frame } = useFrame(props);
  return frame(<input {...control} {...input} {...registration} />);
}

export function SelectField(props: ComponentProps<"select"> & Common) {
  const { label: _label, hint: _hint, error: _error, registration, ...select } = props;
  const { control, frame } = useFrame(props);
  return frame(<select {...control} {...select} {...registration} />);
}
