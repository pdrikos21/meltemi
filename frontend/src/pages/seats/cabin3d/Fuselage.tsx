import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CanvasTexture, type InstancedMesh, Matrix4, SRGBColorSpace } from "three";
import { t } from "../../../language";
import type { CabinPlan } from "./places";
import { wall, windowFrame, windowGlass } from "./shapes";

const RIGHT = new Matrix4().makeRotationY(-Math.PI / 2);
const LEFT = new Matrix4().makeRotationY(Math.PI / 2);
/** Room for the galley at both ends */
const ENDS = 2.2;

/** The lit word above an exit. */
function exitSign(word: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 80;
  const pen = canvas.getContext("2d");
  if (pen) {
    pen.fillStyle = "#c81e1e";
    pen.fillRect(0, 0, 256, 80);
    pen.fillStyle = "#ffffff";
    pen.font = '700 46px "Commissioner Variable", sans-serif';
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(word, 128, 43);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The body of the plane around the seats. Its roof is cut away, so the camera can look in. */
export function Fuselage({ plan }: { plan: CabinPlan }) {
  const { rows, aisles, aisleWidth, exits, halfWidth, end } = plan;
  const front = -ENDS;
  const length = end + 2 * ENDS;
  const middle = front + length / 2;
  const shapes = useMemo(() => ({ wall: wall(length), glass: windowGlass(), frame: windowFrame() }), [length]);
  const glass = useRef<InstancedMesh>(null);
  const frame = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    rows.forEach(({ z }, row) => {
      [RIGHT, LEFT].forEach((turn, side) => {
        const x = (halfWidth + 0.105) * (side === 0 ? 1 : -1);
        const matrix = new Matrix4().makeTranslation(x, 0.98, z - 0.1).multiply(turn);
        glass.current?.setMatrixAt(row * 2 + side, matrix);
        frame.current?.setMatrixAt(row * 2 + side, matrix);
      });
    });
    for (const mesh of [glass.current, frame.current]) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [rows, halfWidth]);

  const word = t("EXIT");
  const sign = useMemo(() => exitSign(word), [word]);
  useEffect(() => () => sign.dispose(), [sign]);
  const doors = [front + 0.55, ...exits, end + ENDS - 0.55];

  return (
    <group>
      <mesh position={[0, -0.03, middle]} receiveShadow>
        <boxGeometry args={[halfWidth * 2 + 0.3, 0.05, length]} />
        <meshStandardMaterial color="#dbe4f0" roughness={0.9} />
      </mesh>
      {aisles.map((x) => (
        <group key={x}>
          <mesh position={[x, 0.002, middle]} receiveShadow>
            <boxGeometry args={[aisleWidth - 0.08, 0.012, length]} />
            <meshStandardMaterial color="#223055" roughness={1} />
          </mesh>
          {/* The light strips that lead to the exits */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[x + (side * (aisleWidth - 0.06)) / 2, 0.012, middle]}>
              <boxGeometry args={[0.018, 0.012, length]} />
              <meshBasicMaterial color="#ffd9a0" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      {[1, -1].map((side) => (
        <group key={side} scale={[side, 1, 1]}>
          <mesh geometry={shapes.wall} position={[halfWidth, 0, front]} receiveShadow>
            {/* The left wall is the right one in a mirror, so both of its faces are drawn */}
            <meshStandardMaterial color="#f4f7fb" roughness={0.6} side={2} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={glass} args={[shapes.glass, undefined, rows.length * 2]}>
        <meshBasicMaterial color="#9fd0ff" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={frame} args={[shapes.frame, undefined, rows.length * 2]}>
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </instancedMesh>
      {doors.map((z) =>
        [1, -1].map((side) => (
          <mesh key={`${z}${side}`} position={[side * (halfWidth - 0.24), 1.5, z]} rotation={[-0.5, 0, 0]}>
            <planeGeometry args={[0.52, 0.16]} />
            <meshBasicMaterial map={sign} toneMapped={false} side={2} />
          </mesh>
        )),
      )}
      {/* The walls at both ends */}
      {[front, front + length].map((z) => (
        <mesh key={z} position={[0, 0.8, z]} receiveShadow>
          <boxGeometry args={[halfWidth * 2 + 0.3, 1.64, 0.06]} />
          <meshStandardMaterial color="#eef3f9" roughness={0.6} />
        </mesh>
      ))}
      {/* The kitchen and the toilets, at both ends and beside the aisles */}
      {[front + 0.5, end + ENDS - 0.5].map((z) =>
        [1, -1].map((side) => {
          const inner = Math.max(...aisles) + aisleWidth / 2;
          return (
            <mesh key={`${z}${side}`} position={[(side * (halfWidth + inner)) / 2, 0.75, z]} castShadow receiveShadow>
              <boxGeometry args={[halfWidth - inner - 0.05, 1.5, 0.9]} />
              <meshStandardMaterial color="#e6ecf4" roughness={0.6} />
            </mesh>
          );
        }),
      )}
    </group>
  );
}
