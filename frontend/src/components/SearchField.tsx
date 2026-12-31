import { Search, X } from "lucide-react";
import { useId, useRef } from "react";
import { t } from "../language";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** What the search found, for example "3 flights". Screen readers hear it after every change */
  result?: string;
  /** For a dark background */
  dark?: boolean;
};

/** A field that makes a list shorter while somebody types. */
export function SearchField({ label, value, onChange, result, dark = false }: Props) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const colours = dark
    ? "border-white/40 bg-deep placeholder:text-white/70 focus-visible:outline-white"
    : "border-field bg-white placeholder:text-deep/70 focus-visible:outline-aegean";
  return (
    <div>
      <label htmlFor={id} className={dark ? "sr-only" : "mb-1.5 block font-medium"}>
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2" aria-hidden="true" />
        <input
          ref={field}
          id={id}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={dark ? label : undefined}
          autoComplete="off"
          spellCheck={false}
          className={`h-12 w-full rounded-xl border pr-12 pl-11 text-base focus-visible:outline-2 [&::-webkit-search-cancel-button]:hidden ${colours}`}
        />
        {value !== "" && (
          <button
            type="button"
            aria-label={t("Clear the search")}
            onClick={() => {
              onChange("");
              field.current?.focus();
            }}
            className={`absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-xl focus-visible:outline-2 ${dark ? "focus-visible:outline-white" : "focus-visible:outline-aegean"}`}
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>
      <p role="status" className={`mt-1.5 min-h-5 text-sm tabular-nums ${dark ? "text-white/75" : "text-deep/75"}`}>
        {result}
      </p>
    </div>
  );
}
