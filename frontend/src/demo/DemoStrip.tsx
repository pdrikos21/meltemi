import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import { t } from "../language";
import { CODE } from "./links";
import { startAgain } from "./start";

const LINK =
  "inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white";

/** Says on every page that this is not the whole system, so nobody takes it for more than it is. */
export function DemoStrip() {
  const again = useMutation({ mutationFn: startAgain });
  return (
    <aside aria-label={t("About this demo")} className="bg-deep text-sm text-white print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 px-4 py-1 sm:px-6">
        <p className="py-1.5">
          <span className="font-semibold">{t("Demo, it runs in your browser.")}</span>{" "}
          {/* A phone needs the space, and the page behind the first link says it too */}
          <span className="max-sm:hidden">{t("No real flights and no real money.")}</span>
        </p>
        <div className="flex flex-wrap gap-x-5">
          <Link to="/status" className={LINK}>
            {t("What is real here?")}
          </Link>
          <a href={CODE} className={LINK}>
            GitHub
          </a>
          <button type="button" className={LINK} disabled={again.isPending} onClick={() => again.mutate()}>
            {t("Start again")}
          </button>
        </div>
      </div>
    </aside>
  );
}
