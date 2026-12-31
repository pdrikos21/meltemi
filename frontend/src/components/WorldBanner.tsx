import { FastForward } from "lucide-react";
import { formatHubClock, TIMES } from "../format";
import { t } from "../language";
import { useTime } from "../time";
import { aheadOf, type Reading, useWorld, worldTime } from "../world";

/** Draws itself every second, so it is a small component of its own. */
function Running({ world }: { world: Reading }) {
  const time = useTime();
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-3 bg-deep px-4 py-2 text-center text-sm text-white print:hidden">
      <FastForward className="size-4 max-sm:hidden" aria-hidden="true" />
      <span>
        {t("Simulated time in Athens:")} <span className="font-semibold tabular-nums">{formatHubClock(worldTime(world, time))}</span>
      </span>
      {world.speed > 1 && <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-semibold">{TIMES + world.speed}</span>}
    </p>
  );
}

/**
 * Tells everybody that the days of the airline are not the days of their own calendar.
 * In real time there is nothing to tell, so it shows nothing.
 */
export function WorldBanner() {
  const { data } = useWorld();
  if (!data || (data.speed === 1 && aheadOf(data) < 60_000)) return null;
  return <Running world={data} />;
}
