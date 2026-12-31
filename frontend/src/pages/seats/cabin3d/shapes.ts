import { BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Box = { size: [number, number, number]; at: [number, number, number]; tilt?: number; round?: number; shade?: number };

/** How far the back of a seat leans. The number on it leans the same way. */
export const TILT = 0.2;

/** Joins soft boxes into one shape, so the graphics card draws all the seats in one go. */
function join(boxes: Box[]): BufferGeometry {
  return mergeGeometries(
    boxes.map(({ size, at, tilt = 0, round = 0.04, shade = 1 }) => {
      const box = new RoundedBoxGeometry(...size, 2, round);
      box.rotateX(tilt);
      box.translate(...at);
      // Multiplies the colour of the seat, so its parts do not melt into one
      const { r, g, b } = new Color(shade, shade, shade);
      const count = box.getAttribute("position").count;
      box.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
      return box;
    }),
  );
}

/** The parts of a seat that show its state by their colour. */
export const seatFabric = () =>
  join([
    { size: [0.42, 0.13, 0.46], at: [0, 0.43, -0.08], round: 0.05, shade: 0.9 },
    { size: [0.42, 0.62, 0.11], at: [0, 0.78, 0.23], tilt: TILT, round: 0.05 },
    { size: [0.34, 0.2, 0.13], at: [0, 1.11, 0.28], tilt: TILT, round: 0.06, shade: 1.25 },
  ]);

/** The parts that are the same on every seat. */
export const seatFrame = () =>
  join([
    // The light edge around the back
    { size: [0.45, 0.66, 0.05], at: [0, 0.78, 0.23], tilt: TILT, round: 0.025 },
    { size: [0.05, 0.07, 0.4], at: [-0.235, 0.61, 0], round: 0.025 },
    { size: [0.05, 0.07, 0.4], at: [0.235, 0.61, 0], round: 0.025 },
    { size: [0.04, 0.34, 0.3], at: [-0.16, 0.2, 0], round: 0.015, shade: 0.55 },
    { size: [0.04, 0.34, 0.3], at: [0.16, 0.2, 0], round: 0.015, shade: 0.55 },
  ]);

/** The right wall from the floor to where the roof is cut away. It stands along z, from 0 to its length. */
export function wall(length: number): BufferGeometry {
  const side = new Shape();
  side.moveTo(0, -0.05);
  side.bezierCurveTo(0.16, 0.35, 0.18, 0.95, 0.02, 1.62);
  side.lineTo(0.2, 1.68);
  side.bezierCurveTo(0.42, 1, 0.4, 0.3, 0.2, -0.05);
  return new ExtrudeGeometry(side, { depth: length, bevelEnabled: false, curveSegments: 16 });
}

const oval = <Line extends Path>(line: Line, width: number, height: number): Line => {
  const [x, y, r] = [width / 2, height / 2, width * 0.48];
  line.moveTo(-x + r, -y);
  line.lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
  line.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  line.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
  line.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return line;
};

export const windowGlass = () => new ExtrudeGeometry(oval(new Shape(), 0.26, 0.38), { depth: 0.01, bevelEnabled: false });

export function windowFrame(width = 0.25, height = 0.37): BufferGeometry {
  const frame = oval(new Shape(), width + 0.11, height + 0.11);
  frame.holes.push(oval(new Path(), width, height));
  return new ExtrudeGeometry(frame, { depth: 0.02, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
}

/** The wall of the cabin from the inside, with an open window at each of these places. It stands along z, towards -x. */
export function panel(windows: number[], { width, height, y }: { width: number; height: number; y: number }): BufferGeometry {
  const [first, last] = [windows[0]! - 4, windows.at(-1)! + 4];
  const flat = new Shape();
  flat.moveTo(first, -0.5);
  flat.lineTo(last, -0.5).lineTo(last, 2.6).lineTo(first, 2.6).lineTo(first, -0.5);
  for (const z of windows) {
    const hole = oval(new Path(), width, height);
    flat.holes.push(new Path(hole.getPoints(10).map((point) => new Vector2(point.x + z, point.y + y))));
  }
  return new ExtrudeGeometry(flat, { depth: 0.09, bevelEnabled: false }).rotateY(-Math.PI / 2);
}

/** Metres from the plane to the end of the wing */
const SPAN = 15;

/** The wing gets thinner and rises on its way out. */
const wingHeight = (x: number, y: number) => y * (1 - (0.8 * x) / SPAN) + (1.35 * x) / SPAN;

/** The gaps around the flaps, drawn on top of the wing. */
export function wingLines(): BufferGeometry {
  const lines: [number, number, number, number][] = [
    [0, 4.7, 5.2, 5.3],
    [5.2, 5.3, 14.2, 7.7],
    [5.2, 5.3, 5.2, 6.4],
    [10, 6.58, 10, 7.43],
    [14.2, 7.7, 14.2, 8.33],
    [0, 1.1, 14.6, 7.35],
  ];
  const ends = lines.flatMap(([x1, z1, x2, z2]) => [x1, wingHeight(x1, 0.1), z1, x2, wingHeight(x2, 0.1), z2]);
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(ends, 3));
}

/** The right wing. Its front edge meets the plane at 0, and it leans back, rises and gets thinner towards its end. */
export function wing(): BufferGeometry {
  const plan = new Shape();
  // Here y is the way to the back
  plan.moveTo(0, 0);
  plan.lineTo(SPAN, 7.2).lineTo(SPAN, 8.5).lineTo(5.2, 6.4).lineTo(0, 6).lineTo(0, 0);
  const shape = new ExtrudeGeometry(plan, { depth: 0.5, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3, steps: 1 });
  shape.rotateX(Math.PI / 2);
  const position = shape.getAttribute("position");
  for (let i = 0; i < position.count; i++) position.setY(i, wingHeight(position.getX(i), position.getY(i)));
  shape.computeVertexNormals();
  return shape;
}

/** The fin at the end of the wing. */
export function winglet(): BufferGeometry {
  const fin = new Shape();
  fin.moveTo(7.2, 0);
  fin.quadraticCurveTo(8.3, 0.4, 8.9, 2.1).lineTo(9.5, 2.1).lineTo(8.6, 0).lineTo(7.2, 0);
  const shape = new ExtrudeGeometry(fin, { depth: 0.07, bevelEnabled: false });
  shape.rotateY(-Math.PI / 2);
  shape.translate(SPAN + 0.03, 1.28, 0);
  return shape;
}
