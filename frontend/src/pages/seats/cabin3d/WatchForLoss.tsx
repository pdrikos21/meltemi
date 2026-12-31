import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/** A graphics card can drop its picture at any time, for example when the laptop changes to another card. */
export function WatchForLoss({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [canvas, onLost]);
  return null;
}
