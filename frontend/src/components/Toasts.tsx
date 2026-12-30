import { CircleCheck, X } from "lucide-react";
import { t } from "../language";
import { closeToast, useToasts } from "../toasts";

/** The list is always on the page, because screen readers announce only what changes inside a list they know. */
export function Toasts() {
  const toasts = useToasts();
  return (
    <ul
      aria-live="polite"
      aria-label={t("Messages")}
      className="pointer-events-none fixed inset-x-4 top-24 z-40 grid justify-items-center gap-3 sm:left-auto sm:right-6 sm:justify-items-end print:hidden"
    >
      {toasts.map(({ id, text }) => (
        <li
          key={id}
          className="appear pointer-events-auto flex max-w-sm items-center gap-3 rounded-2xl bg-deep py-2 pr-2 pl-4 font-medium text-white shadow-xl shadow-deep/25"
        >
          <CircleCheck className="size-6 shrink-0 text-emerald-300" aria-hidden="true" />
          <span className="py-1.5">{text}</span>
          <button
            type="button"
            aria-label={t("Close message")}
            onClick={() => closeToast(id)}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
