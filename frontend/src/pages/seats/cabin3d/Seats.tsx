import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, type InstancedMesh, Matrix4 } from "three";
import type { Seat } from "../../../api";
import { FABRIC } from "./colours";
import { Labels } from "./labels";
import type { CabinPlan } from "./places";
import { seatFabric, seatFrame, TILT } from "./shapes";
import { easing } from "./easing";

/** A finger or a mouse that moved this many pixels was looking around, not choosing. */
const STILL = 6;

type Props = {
  plan: CabinPlan;
  seats: Map<string, Seat>;
  busySeat: string | undefined;
  /** the seat under the mouse or the keyboard */
  pointed: string | undefined;
  onPoint: (seat: string | undefined) => void;
  onChoose: (seat: Seat) => void;
};

/** All the seats. One drawing order covers hundreds of them, so the cabin also moves smoothly on a modest computer. */
export function Seats({ plan, seats, busySeat, pointed, onPoint, onChoose }: Props) {
  const { places, rows, aisles } = plan;
  const invalidate = useThree((state) => state.invalidate);
  const fabric = useRef<InstancedMesh>(null);
  const frame = useRef<InstancedMesh>(null);
  const target = useRef<InstancedMesh>(null);
  const shapes = useMemo(() => ({ fabric: seatFabric(), frame: seatFrame(), target: new BoxGeometry(0.5, 1.2, 0.7) }), []);

  useLayoutEffect(() => {
    const matrix = new Matrix4();
    places.forEach(({ x, z }, index) => {
      fabric.current?.setMatrixAt(index, matrix.makeTranslation(x, 0, z));
      frame.current?.setMatrixAt(index, matrix);
      target.current?.setMatrixAt(index, matrix.makeTranslation(x, 0.62, z + 0.05));
    });
    for (const mesh of [fabric.current, frame.current, target.current]) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [places]);

  // The colour that each seat is on its way to
  const wanted = useMemo(
    () =>
      places.map(({ seat }) => {
        const colour = new Color(FABRIC[seats.get(seat)?.status ?? "BOOKED"]);
        if (seat === busySeat) return colour.lerp(new Color(FABRIC.MINE), 0.5);
        return seat === pointed && seats.get(seat)?.status !== "MINE" ? colour.lerp(new Color("#ffffff"), 0.18) : colour;
      }),
    [places, seats, busySeat, pointed],
  );
  useEffect(() => invalidate(), [wanted, invalidate]);

  const colour = useMemo(() => new Color(), []);
  useFrame((state, delta) => {
    const mesh = fabric.current;
    if (!mesh) return;
    const step = mesh.instanceColor ? easing(delta, 9) : 1;
    let moving = false;
    wanted.forEach((goal, index) => {
      if (mesh.instanceColor) mesh.getColorAt(index, colour);
      const far = Math.abs(goal.r - colour.r) + Math.abs(goal.g - colour.g) + Math.abs(goal.b - colour.b);
      if (step < 1 && far === 0) return;
      const near = far < 0.01;
      mesh.setColorAt(index, near ? goal : colour.lerp(goal, step));
      moving ||= !near && step < 1;
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (moving) state.invalidate();
  });

  const labels = useMemo(() => new Labels(places.length + rows.length), [places, rows]);
  useEffect(() => () => labels.dispose(), [labels]);
  useEffect(() => {
    const draw = () => {
      labels.draw([
        ...places.map(({ seat }) => ({ text: seat, status: seats.get(seat)?.status ?? ("BOOKED" as const) })),
        ...rows.map(({ number }) => ({ text: number })),
      ]);
      invalidate();
    };
    draw();
    // The first labels may come before the font of the page
    void document.fonts?.ready.then(draw);
  }, [labels, places, rows, seats, invalidate]);

  const squares = useMemo(
    () => ({
      seats: labels.squares(0, places.map(({ x, z }) => ({ x, y: 0.83, z: z + 0.306 })), 0.36, TILT),
      rows: aisles.map((x) =>
        labels.squares(
          places.length,
          // A little in front of the row, because from up here the backs hide the floor beside them
          rows.map(({ z }) => ({ x, y: 0.05, z: z - 0.48 })),
          0.44,
          -Math.PI / 2 + 0.35,
        ),
      ),
    }),
    [labels, places, rows, aisles],
  );

  const seatOf = (event: ThreeEvent<MouseEvent>) => seats.get(places[event.instanceId ?? -1]?.seat ?? "");

  return (
    <group>
      <instancedMesh ref={fabric} args={[shapes.fabric, undefined, places.length]} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.75} />
      </instancedMesh>
      <instancedMesh ref={frame} args={[shapes.frame, undefined, places.length]} castShadow receiveShadow>
        <meshStandardMaterial vertexColors color="#dfe4ec" roughness={0.45} />
      </instancedMesh>
      {[squares.seats, ...squares.rows].map((square) => (
        <mesh key={square.uuid} geometry={square}>
          <meshBasicMaterial map={labels.texture} transparent alphaTest={0.05} toneMapped={false} />
        </mesh>
      ))}
      {/* Nobody sees these boxes, but they are easier to hit than the exact shape of a seat */}
      <instancedMesh
        ref={target}
        args={[shapes.target, undefined, places.length]}
        visible={false}
        onPointerMove={(event) => {
          event.stopPropagation();
          // A finger has no place to rest, so it only chooses
          if (event.pointerType === "mouse") onPoint(seatOf(event)?.number);
        }}
        onPointerOut={() => onPoint(undefined)}
        onClick={(event) => {
          event.stopPropagation();
          const seat = seatOf(event);
          if (seat && event.delta < STILL) onChoose(seat);
        }}
      />
    </group>
  );
}
