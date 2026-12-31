import { lazy, Suspense, useState } from "react";
import { t } from "../../language";
import { Aircraft } from "./Aircraft";
import { Cabin, type CabinProps, Legend, LiveSign } from "./Cabin";
import { canDraw3D, chooseView, preferredView, type View } from "./cabinChoice";
import { Fragile } from "./Fragile";
import { layoutOf, TWIN_AISLE } from "./seatPlan";

// The library of the 3D cabin is large, so it arrives only for who looks at it
const Cabin3D = lazy(async () => ({ default: (await import("./cabin3d/Cabin3D")).Cabin3D }));

function Switch({ view, onChoose }: { view: View; onChoose: (view: View) => void }) {
  return (
    <div role="group" aria-label={t("View of the cabin")} className="flex rounded-full bg-white p-1 shadow-lg shadow-aegean/10">
      {(["2D", "3D"] as const).map((one) => (
        <button
          key={one}
          type="button"
          aria-pressed={view === one}
          onClick={() => onChoose(one)}
          className="min-h-11 rounded-full px-6 font-semibold text-deep/75 hover:text-aegean focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean aria-pressed:bg-aegean aria-pressed:text-white"
        >
          {one}
        </button>
      ))}
    </div>
  );
}

type Props = CabinProps & {
  live: boolean;
  /** the local time of the departure, for the light outside */
  departure: string;
  /** called with the seat that a passenger of the 3D cabin looks at, and with nothing when the flat map comes */
  onLook: (seat: string | undefined) => void;
};

/** The cabin, flat or in three dimensions. Both show the same seats and do the same when somebody chooses one. */
export function CabinView({ live, departure, onLook, ...cabin }: Props) {
  const [possible, setPossible] = useState(canDraw3D);
  const [failed, setFailed] = useState(false);
  const [wanted, setWanted] = useState(preferredView);
  const view = possible ? wanted : "2D";

  function giveUp() {
    onLook(undefined);
    setPossible(false);
    setFailed(true);
  }

  return (
    <div>
      <Legend view={view} />
      <div className={`mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 ${possible ? "justify-between" : "justify-center"}`}>
        <LiveSign live={live} />
        {possible && (
          <Switch
            view={view}
            onChoose={(next) => {
              setWanted(next);
              if (next === "2D") onLook(undefined);
              chooseView(next);
            }}
          />
        )}
      </div>
      <p role="status" className="text-center text-sm text-deep/75">
        {failed && t("This device could not draw the 3D cabin, so here is the flat map.")}
      </p>
      <div className="-mx-4 mt-4 sm:mx-0">
        {view === "3D" ? (
          <Fragile onFailure={giveUp}>
            <Suspense
              fallback={
                <p className="flex h-[48dvh] min-h-80 items-center justify-center bg-[#c9e0f9] sm:rounded-3xl lg:h-[min(70dvh,44rem)]">
                  {t("Preparing the cabin...")}
                </p>
              }
            >
              <Cabin3D {...cabin} departure={departure} onLook={onLook} onLost={giveUp} />
            </Suspense>
          </Fragile>
        ) : (
          <Aircraft wide={layoutOf(cabin.seats) === TWIN_AISLE}>
            <Cabin {...cabin} />
          </Aircraft>
        )}
      </div>
    </div>
  );
}
