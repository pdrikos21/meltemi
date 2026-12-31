import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { timeOf } from "../../format";
import { t } from "../../language";
import { StagePill } from "./StagePill";
import { useCourse } from "./useCourse";

/** What a passenger with a ticket has to know today: the gate, a new time and whether the boarding has started. */
export function FlightNow({ code }: { code: string }) {
  const { data } = useCourse(code);
  // The ticket is just as good without it
  if (!data) return null;
  const { stage, gate, delayMinutes, expectedDeparture } = data.flight;
  return (
    <Link
      to={`/flights/${code}`}
      className="appear mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl bg-white px-5 py-4 shadow-lg shadow-aegean/10 hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean print:hidden"
    >
      <StagePill stage={stage} />
      <span>
        {gate ? (
          <>
            {t("Gate")} <span className="text-lg font-bold">{gate}</span>
          </>
        ) : (
          t("The gate is announced two hours before the departure.")
        )}
      </span>
      {delayMinutes > 0 && (
        <span className="text-amber-800">
          {t("New time")} <span className="text-lg font-bold tabular-nums">{timeOf(expectedDeparture)}</span>
        </span>
      )}
      <span className="ml-auto inline-flex items-center gap-2 font-semibold text-aegean">
        {t("Flight status")}
        <ArrowRight className="size-5" aria-hidden="true" />
      </span>
    </Link>
  );
}
