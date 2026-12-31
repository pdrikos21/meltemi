import { Canvas } from "@react-three/fiber";
import { Minus, PlaneTakeoff, Plus, X } from "lucide-react";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Seat } from "../../../api";
import { formatShortPrice } from "../../../format";
import { t } from "../../../language";
import { Cabin, type CabinProps, isTaken } from "../Cabin";
import { LOOKS } from "../SeatShape";
import { placeOf } from "../seatPlan";
import { Fuselage } from "./Fuselage";
import { planCabin } from "./places";
import { Seats } from "./Seats";
import { distanceOf, LENS, type Look, View } from "./View";
import { WatchForLoss } from "./WatchForLoss";
import { WindowView } from "./WindowView";

const FAR = 0.75;
const NEAR = 2.4;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const BUTTON =
  "flex size-12 items-center justify-center bg-white text-deep hover:bg-foam focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-aegean disabled:text-field";

type Props = CabinProps & {
  /** the local time of the departure, for the light outside */
  departure: string;
  /** called with the seat that the passenger looks at */
  onLook: (seat: string) => void;
  /** called when the graphics card gives up */
  onLost: () => void;
};

/**
 * The cabin in three dimensions. The flat map stays behind it for the keyboard and for screen readers:
 * it is there but not visible, and the camera follows the seat that has the focus.
 */
export function Cabin3D({ departure, onLook, onLost, ...cabin }: Props) {
  const { seats, priceCents, busySeat, onChoose } = cabin;
  // The seats come again every few seconds, but the cabin itself never changes
  const [plan] = useState(() => planCabin(seats));
  const bySeat = useMemo(() => new Map(seats.map((seat) => [seat.number, seat])), [seats]);
  const mine = seats.findLast((seat) => seat.status === "MINE")?.number;
  const [first, last] = [plan.rows[0]?.z ?? 0, plan.end];

  const [look, setLook] = useState<Look>(() => ({
    z: clamp(plan.places.find(({ seat }) => seat === mine)?.z ?? 2.2, first, last),
    zoom: 1,
    turn: 0,
  }));
  const [pointed, setPointed] = useState<string>();
  const label = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; look: Look }>(undefined);

  const move = (change: Partial<Look>) =>
    setLook((now) => {
      const next = { ...now, ...change };
      return {
        z: clamp(next.z, first, last),
        zoom: clamp(next.zoom, FAR, NEAR),
        turn: clamp(next.turn, -0.7, 0.7),
      };
    });

  function followPointer(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || event.buttons === 0) return;
    // The seat stays under the finger that pulls it
    const { clientWidth, clientHeight } = event.currentTarget;
    const metres = (1.15 * distanceOf(start.look.zoom, plan.halfWidth, clientWidth, clientHeight)) / clientHeight;
    move({
      z: start.look.z - (event.clientY - start.y) * metres,
      turn: start.look.turn - (event.clientX - start.x) * 0.003,
    });
  }

  const at = pointed ?? mine;
  useEffect(() => {
    // Without a seat, the last one stays, because the mouse crosses the gaps between the seats all the time
    if (at) onLook(at);
  }, [at, onLook]);
  // A phone has no room for a second picture, so there it opens over the cabin
  const [window, setWindow] = useState(false);

  const shown = bySeat.get(at ?? "");
  const mark = plan.places.find(({ seat }) => seat === shown?.number);
  const row = plan.rows.findLast(({ z }) => z <= look.z + 0.3) ?? plan.rows[0];
  const index = row ? plan.rows.indexOf(row) : 0;

  return (
    <div className="relative h-[48dvh] min-h-80 overflow-hidden bg-linear-to-b from-[#a9cdf5] to-[#e4f0fd] sm:rounded-3xl lg:h-[min(70dvh,44rem)]">
      <div className="sr-only">
        <Cabin
          {...cabin}
          onVisit={(seat) => {
            setPointed(seat);
            const place = plan.places.find((one) => one.seat === seat);
            if (place) move({ z: place.z, turn: 0 });
          }}
        />
      </div>
      <div
        aria-hidden="true"
        // A finger that pulls the cabin must not scroll the page. The page scrolls beside it
        className={`absolute inset-0 touch-none ${pointed ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}`}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, look };
        }}
        onPointerMove={followPointer}
        onPointerUp={() => (drag.current = undefined)}
        onPointerCancel={() => (drag.current = undefined)}
      >
        <Canvas
          frameloop="demand"
          dpr={[1, 2]}
          // The colours stay as they are in the legend
          flat
          shadows="percentage"
          camera={{ fov: LENS, near: 0.1, far: 60 }}
          onCreated={({ gl }) => {
            // The cabin does not move, so its shadows are drawn once
            gl.shadowMap.autoUpdate = false;
            gl.shadowMap.needsUpdate = true;
          }}
        >
          <fog attach="fog" args={["#c5ddf8", 12, 30]} />
          <hemisphereLight args={["#ffffff", "#c3d2ea", 2.3]} />
          <directionalLight
            position={[4, 9, last / 2 + 4]}
            target-position={[0, 0, last / 2]}
            intensity={1.7}
            castShadow
            shadow-mapSize={[2048, 4096]}
            shadow-camera-left={-6}
            shadow-camera-right={6}
            shadow-camera-top={last / 2 + 4}
            shadow-camera-bottom={-last / 2 - 4}
            shadow-bias={-0.0006}
            shadow-normalBias={0.02}
          />
          <Fuselage plan={plan} />
          <Seats
            plan={plan}
            seats={bySeat}
            busySeat={busySeat}
            pointed={pointed}
            onPoint={setPointed}
            onChoose={(seat) => !isTaken(seat) && onChoose(seat)}
          />
          <WatchForLoss onLost={onLost} />
          <View look={look} halfWidth={plan.halfWidth} mark={mark} label={label} />
        </Canvas>
        <div ref={label} className="pointer-events-none absolute top-0 left-0 pb-1" style={{ visibility: "hidden" }}>
          {shown && (
            <SeatLabel
              seat={shown}
              legroom={shown.number === pointed && shown.extraCents !== undefined}
              // A chosen seat keeps its number in sight, and says the rest when somebody asks
              text={
                shown.number === pointed &&
                `${placeOf(shown.number)}, ${
                  shown.number === busySeat
                    ? t("one moment")
                    : shown.status === "FREE"
                      ? formatShortPrice(priceCents + (shown.extraCents ?? 0))
                      : t(LOOKS[shown.status].word)
                }`
              }
            />
          )}
        </div>
      </div>

      <div className="absolute top-4 right-4 grid overflow-hidden rounded-2xl shadow-lg shadow-deep/15">
        <button
          type="button"
          aria-label={t("Closer")}
          disabled={look.zoom >= NEAR}
          onClick={() => move({ zoom: look.zoom * 1.25 })}
          className={BUTTON}
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t("Further away")}
          disabled={look.zoom <= FAR}
          onClick={() => move({ zoom: look.zoom * 0.8 })}
          className={`${BUTTON} border-t border-line`}
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
      </div>
      <label
        // The panel at the bottom of a phone would cover it there
        className="absolute top-4 right-20 left-4 flex max-w-md items-center gap-4 rounded-2xl bg-white/90 px-4 shadow-lg shadow-deep/15 backdrop-blur-sm sm:px-5 lg:inset-x-4 lg:top-auto lg:bottom-4 lg:mx-auto"
      >
        <span className="min-w-20 font-semibold tabular-nums">{t("Row {{number}}", { number: row?.number ?? "" })}</span>
        <input
          type="range"
          aria-label={t("Walk along the cabin")}
          aria-valuetext={t("Row {{number}}", { number: row?.number ?? "" })}
          min={0}
          max={plan.rows.length - 1}
          value={index}
          onChange={(event) => move({ z: plan.rows[Number(event.target.value)]?.z ?? 0 })}
          className="h-12 min-w-0 flex-1 accent-aegean"
        />
      </label>
      {mine && !window && (
        <button
          type="button"
          onClick={() => setWindow(true)}
          className="absolute bottom-4 left-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 font-semibold text-aegean shadow-lg shadow-deep/15 focus-visible:outline-2 focus-visible:outline-aegean lg:hidden"
        >
          <PlaneTakeoff className="size-5" aria-hidden="true" />
          {t("The view from {{seat}}", { seat: mine })}
        </button>
      )}
      {mine && window && (
        <div className="appear absolute inset-0 lg:hidden">
          <WindowView seats={seats} from={mine} departure={departure} onLost={() => setWindow(false)} className="size-full" />
          <button
            type="button"
            aria-label={t("Back to the cabin")}
            onClick={() => setWindow(false)}
            className="absolute top-4 right-4 flex size-12 items-center justify-center rounded-2xl bg-white text-deep shadow-lg shadow-deep/30 focus-visible:outline-2 focus-visible:outline-aegean"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

/** The balloon over a seat, with its point on the seat. */
function SeatLabel({ seat, text, legroom }: { seat: Seat; text: string | false; legroom: boolean }) {
  return (
    <div className="flex flex-col items-center drop-shadow-lg">
      <p className="rounded-xl bg-white px-3.5 py-1.5 text-center leading-tight">
        <span className={`block text-lg font-bold ${seat.status === "MINE" ? "text-aegean" : ""}`}>{seat.number}</span>
        {text && <span className="block text-sm whitespace-nowrap text-deep/75">{text}</span>}
        {legroom && <span className="block text-sm font-semibold text-emerald-800">{t("more legroom")}</span>}
      </p>
      <span className="-mt-1.5 size-3 rotate-45 rounded-[2px] bg-white" />
    </div>
  );
}
