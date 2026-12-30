import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useState } from "react";
import type { FieldError, UseFormRegisterReturn } from "react-hook-form";
import { t, type Words } from "../language";

type Common = {
  label: string;
  hint?: string;
  error?: FieldError;
  registration: UseFormRegisterReturn;
};

const CONTROL =
  "block h-12 w-full rounded-xl border border-field bg-white px-3.5 text-base transition-colors hover:border-aegean focus-visible:outline-2 focus-visible:outline-aegean aria-invalid:border-red-700";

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
      <label htmlFor={id} className="mb-1.5 block font-medium">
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
          {t(error.message as Words)}
        </p>
      )}
    </div>
  );
  return { control, frame };
}

export function Field(props: ComponentProps<"input"> & Common) {
  const { label, hint: _hint, error: _error, registration, type, ...input } = props;
  const { control, frame } = useFrame(props);
  const [visible, setVisible] = useState(false);
  if (type !== "password") return frame(<input type={type} {...control} {...input} {...registration} />);
  const Icon = visible ? EyeOff : Eye;
  return frame(
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        {...control}
        {...input}
        {...registration}
        className={`${CONTROL} pr-13`}
      />
      <button
        type="button"
        aria-label={t("Show {{field}}", { field: label.toLowerCase() })}
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-xl text-deep/75 hover:text-aegean focus-visible:outline-2 focus-visible:outline-aegean"
      >
        <Icon className="size-5" aria-hidden="true" />
      </button>
    </div>,
  );
}

export function SelectField(props: ComponentProps<"select"> & Common) {
  const { label: _label, hint: _hint, error: _error, registration, ...select } = props;
  const { control, frame } = useFrame(props);
  return frame(<select {...control} {...select} {...registration} />);
}
