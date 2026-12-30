import { Logo } from "../../components/Logo";
import { t } from "../../language";
import { digits } from "./testCards";

/** A plastic card that shows the number while it is typed. The field below says the same, so this is decoration. */
export function CardPicture({ number }: { number: string }) {
  const typed = digits(number).slice(0, 16).padEnd(16, "\u2022");
  return (
    <div
      aria-hidden="true"
      className="flex aspect-[1.7] w-full max-w-xs flex-col justify-between rounded-2xl bg-linear-to-br from-aegean to-deep p-5 text-white shadow-lg shadow-aegean/25"
    >
      <div className="flex items-start justify-between">
        <Logo />
        <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold tracking-wider">{t("TEST CARD")}</span>
      </div>
      <p className="flex justify-between text-lg font-semibold tabular-nums sm:text-xl">
        {[0, 4, 8, 12].map((start) => (
          <span key={start}>{typed.slice(start, start + 4)}</span>
        ))}
      </p>
    </div>
  );
}
