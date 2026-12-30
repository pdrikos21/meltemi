import { Check } from "lucide-react";
import { t, words } from "../language";

const STEPS = [words("Flight"), words("Seats"), words("Payment")] as const;

/** Where the passenger is on the way to a ticket. */
export function Steps({ current }: { current: (typeof STEPS)[number] }) {
  const position = STEPS.indexOf(current);
  return (
    <ol aria-label={t("Steps")} className="flex items-start text-sm font-medium">
      {STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={index === position ? "step" : undefined}
          className={`relative flex w-20 flex-col items-center gap-1.5 sm:w-28 ${index === position ? "font-semibold text-aegean" : index > position ? "text-deep/75" : ""}`}
        >
          {/* The line from the step before */}
          {index > 0 && (
            <span
              aria-hidden="true"
              className={`absolute top-3 right-[calc(50%+1.125rem)] left-[calc(-50%+1.125rem)] h-0.5 ${index <= position ? "bg-aegean" : "bg-line"}`}
            />
          )}
          <span
            aria-hidden="true"
            className={`flex size-6 items-center justify-center rounded-full border-2 ${index < position ? "border-aegean bg-aegean text-white" : index === position ? "border-aegean bg-white" : "border-field bg-white"}`}
          >
            {index < position && <Check className="size-4" strokeWidth={3} />}
            {index === position && <span className="size-2.5 rounded-full bg-aegean" />}
          </span>
          {t(step)}
          {index < position && <span className="sr-only">{t("done")}</span>}
        </li>
      ))}
    </ol>
  );
}
