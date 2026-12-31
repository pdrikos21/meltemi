import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import { Vector3 } from "three";
import { easing } from "./easing";

/** Where the passenger looks: the place along the cabin, how close and how far to a side. At zoom 1 the whole width fits. */
export type Look = { z: number; zoom: number; turn: number };

/** How far down the camera looks, as an angle */
const DOWN = 0.74;
export const LENS = 42;

/** How far away the camera stands. A narrow screen needs more distance for the same cabin. */
export function distanceOf(zoom: number, halfWidth: number, width: number, height: number): number {
  const half = Math.tan((LENS * Math.PI) / 360) * Math.min(width / height, 1.3);
  return (halfWidth + 0.55) / half / zoom;
}

type Props = {
  look: Look;
  halfWidth: number;
  /** a place whose label follows it on the screen */
  mark: { x: number; z: number } | undefined;
  label: RefObject<HTMLElement | null>;
};

/** Moves the camera to where the passenger wants to look, and the label to its seat. */
export function View({ look, halfWidth, mark, label }: Props) {
  const invalidate = useThree((state) => state.invalidate);
  const now = useRef<Look>(undefined);
  const point = useMemo(() => new Vector3(), []);
  useEffect(() => invalidate(), [look, mark, invalidate]);

  useFrame(({ camera, size, invalidate: again }, delta) => {
    const step = easing(delta, 7);
    const from = now.current ?? look;
    const next = {
      z: from.z + (look.z - from.z) * step,
      zoom: from.zoom + (look.zoom - from.zoom) * step,
      turn: from.turn + (look.turn - from.turn) * step,
    };
    const left = Math.abs(look.z - next.z) + Math.abs(look.zoom - next.zoom) + Math.abs(look.turn - next.turn);
    now.current = left < 0.002 ? look : next;
    const { z, zoom, turn } = now.current;
    const distance = distanceOf(zoom, halfWidth, size.width, size.height);
    camera.position.set(
      Math.sin(turn) * distance * Math.cos(DOWN),
      0.5 + distance * Math.sin(DOWN),
      z + Math.cos(turn) * distance * Math.cos(DOWN),
    );
    camera.lookAt(0, 0.5, z);
    camera.updateMatrixWorld();

    if (label.current) {
      if (mark) {
        point.set(mark.x, 1.2, mark.z + 0.3).project(camera);
        const x = ((point.x + 1) / 2) * size.width;
        const y = ((1 - point.y) / 2) * size.height;
        label.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      }
      label.current.style.visibility = mark && Math.abs(point.x) < 1 && Math.abs(point.y) < 1 ? "visible" : "hidden";
    }
    if (left >= 0.002) again();
  });
  return null;
}
