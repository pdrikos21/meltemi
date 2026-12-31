import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type InstancedMesh, Matrix4 } from "three";
import type { Seat } from "../../../api";
import { t } from "../../../language";
import { calm } from "../../../motion";
import { placeOf } from "../seatPlan";
import { FABRIC } from "./colours";
import { daylight } from "./daylight";
import { easing } from "./easing";
import { Outside } from "./Outside";
import { type CabinPlan, type Place, planCabin } from "./places";
import { panel, seatFabric, windowFrame } from "./shapes";
import { WatchForLoss } from "./WatchForLoss";

/** The eyes of a passenger who sits */
const EYES = 1.14;
const WINDOW = { width: 0.32, height: 0.46, y: 1.06 };
/** Where the wing starts, as a part of the cabin, and how deep it is at the plane */
const WING = { start: 0.36, depth: 6 };

type Eye = { x: number; y: number; z: number };

/** Turns the head to the nearest window, and glides there when the passenger points at another seat. */
function Head({ eye, target }: { eye: Eye; target: Eye }) {
  const invalidate = useThree((state) => state.invalidate);
  const now = useRef<{ eye: Eye; target: Eye }>(undefined);
  useEffect(() => invalidate(), [eye, target, invalidate]);
  useFrame(({ camera, invalidate: again }, delta) => {
    const step = now.current ? easing(delta, 6) : 1;
    const from = now.current ?? { eye, target };
    const go = (a: Eye, b: Eye) => ({ x: a.x + (b.x - a.x) * step, y: a.y + (b.y - a.y) * step, z: a.z + (b.z - a.z) * step });
    now.current = { eye: go(from.eye, eye), target: go(from.target, target) };
    camera.position.set(now.current.eye.x, now.current.eye.y, now.current.eye.z);
    camera.lookAt(now.current.target.x, now.current.target.y, now.current.target.z);
    if (Math.abs(now.current.eye.z - eye.z) + Math.abs(now.current.eye.x - eye.x) > 0.002) again();
  });
  return null;
}

/** The wall with its windows and the seats around the passenger. Everything is drawn as the right side of the plane. */
function Inside({ plan, seat, night }: { plan: CabinPlan; seat: Place; night: number }) {
  const { rows, halfWidth } = plan;
  const wallX = halfWidth + 0.1;
  const shapes = useMemo(
    () => ({
      wall: panel(rows.map(({ z }) => z - 0.1), WINDOW),
      frame: windowFrame(WINDOW.width - 0.02, WINDOW.height - 0.02),
      seat: seatFabric(),
    }),
    [rows],
  );
  // Only the seats of the same side that are close enough to be seen
  const around = useMemo(
    () =>
      plan.places.filter(
        (one) => one.seat !== seat.seat && one.x * side(seat) >= 0 && Math.abs(one.z - seat.z) < 3 && one.z <= seat.z + 0.01,
      ),
    [plan, seat],
  );
  const seats = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const matrix = new Matrix4();
    around.forEach(({ x, z }, index) => seats.current?.setMatrixAt(index, matrix.makeTranslation(Math.abs(x), 0, z)));
    if (seats.current) {
      seats.current.count = around.length;
      seats.current.instanceMatrix.needsUpdate = true;
    }
  }, [around]);
  return (
    <group>
      <mesh geometry={shapes.wall} position={[wallX + 0.09, 0, 0]}>
        <meshStandardMaterial color="#e9edf3" roughness={0.75} />
      </mesh>
      {rows
        .filter(({ z }) => Math.abs(z - seat.z) < 3)
        .map(({ number, z }) => (
          <mesh key={number} geometry={shapes.frame} position={[wallX, WINDOW.y, z - 0.1]} rotation={[0, -Math.PI / 2, 0]}>
            <meshStandardMaterial color="#ffffff" roughness={0.5} />
          </mesh>
        ))}
      <instancedMesh ref={seats} args={[shapes.seat, undefined, 48]} frustumCulled={false}>
        <meshStandardMaterial vertexColors color={FABRIC.FREE} roughness={0.8} />
      </instancedMesh>
      {/* The lamps of the cabin, so the wall is not black against the sky */}
      <pointLight
        position={[Math.max(Math.abs(seat.x) - 0.3, wallX - 1.6), 2.1, seat.z - 0.4]}
        intensity={2.6 + 4 * night}
        distance={6}
        color="#ffe9cc"
      />
    </group>
  );
}

const side = (place: Place) => (place.x < 0 ? -1 : 1);

/** Whether the wing is in the way of the view down, which is what people ask about a seat. */
function whereIs(seat: Place, wingStart: number): string {
  if (seat.z < wingStart - 1) return t("in front of the wing");
  return seat.z > wingStart + WING.depth + 1 ? t("behind the wing") : t("over the wing");
}

type Props = {
  seats: Seat[];
  /** the number of the seat to look from */
  from: string;
  /** the local time of the departure, like 2027-08-13T10:00:00 */
  departure: string;
  onLost: () => void;
  className?: string;
};

/** What a passenger sees from a seat: the nearest window, and through it the wing and the light of that hour. */
export function WindowView({ seats, from, departure, onLost, className = "" }: Props) {
  const [plan] = useState(() => planCabin(seats));
  const hour = Number(departure.slice(11, 13)) + Number(departure.slice(14, 16)) / 60;
  const light = useMemo(() => daylight(hour), [hour]);
  const seat = plan.places.find((place) => place.seat === from) ?? plan.places[0]!;
  const wingStart = plan.end * WING.start;
  const [eye, target] = useMemo(() => {
    // The head moves a little away from the wing, so the wing comes into the window
    const lean = Math.max(-1, Math.min(1, (wingStart + 5 - seat.z) / 7)) * 0.3;
    const window = { x: plan.halfWidth + 0.1, y: WINDOW.y - 0.02, z: seat.z - 0.1 };
    return [{ x: Math.abs(seat.x) - 0.05, y: EYES, z: window.z - lean }, window];
  }, [plan, seat, wingStart]);

  return (
    <figure className={`overflow-hidden bg-deep text-white ${className}`}>
      <div aria-hidden="true" className="absolute inset-0">
        <Canvas flat frameloop={calm() ? "demand" : "always"} dpr={[1, 2]} camera={{ fov: 52, near: 0.05, far: 1400 }}>
          <WatchForLoss onLost={onLost} />
          {/* The left side is the right one in a mirror. A new key, so the head does not fly through the wall */}
          <group key={side(seat)} scale={[side(seat), 1, 1]}>
            <Outside light={light} halfWidth={plan.halfWidth} wingStart={wingStart} left={side(seat) < 0} z={seat.z} />
            <Inside plan={plan} seat={seat} night={light.night} />
          </group>
          <Head
            key={`head${side(seat)}`}
            eye={{ ...eye, x: eye.x * side(seat) }}
            target={{ ...target, x: target.x * side(seat) }}
          />
        </Canvas>
        <div className="absolute inset-0 bg-linear-to-t from-deep/85 to-transparent to-45%" />
      </div>
      <figcaption className="absolute inset-x-5 bottom-3.5 flex items-baseline gap-3">
        <span className="text-2xl font-bold tabular-nums">{seat.seat}</span>
        <span className="font-medium">
          {placeOf(seat.seat)}, {whereIs(seat, wingStart)}
        </span>
      </figcaption>
    </figure>
  );
}
