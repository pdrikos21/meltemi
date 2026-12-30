import type { Airport } from "../../api";

export type Point = [longitude: number, latitude: number];

const EARTH_RADIUS_KM = 6371;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (angle: number) => (angle * 180) / Math.PI;

export const pointOf = ({ longitude, latitude }: Airport): Point => [longitude, latitude];

/** The shortest way over the surface of the earth. */
export function distanceKm(from: Airport, to: Airport): number {
  const latitude = radians(to.latitude - from.latitude);
  const longitude = radians(to.longitude - from.longitude);
  const half =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(longitude / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(half));
}

// The map stretches the north, so curves and angles are measured on the flat map and not in degrees
const toFlat = ([longitude, latitude]: Point): Point => [
  radians(longitude),
  Math.log(Math.tan(Math.PI / 4 + radians(latitude) / 2)),
];
const fromFlat = ([x, y]: Point): Point => [degrees(x), degrees(2 * Math.atan(Math.exp(y)) - Math.PI / 2)];

/**
 * A place on the drawn route.
 *
 * <p>The curve is only for the eye. Real flights follow airways, which this project does not know.
 *
 * @param part 0 at the origin and 1 at the destination
 * @returns the point, and how far the nose of the plane turns clockwise from the east
 */
export function onRoute(from: Airport, to: Airport, part: number): { point: Point; angle: number } {
  const [x1, y1] = toFlat(pointOf(from));
  const [x2, y2] = toFlat(pointOf(to));
  // The bow always goes to the north, whichever way the plane flies
  const side = x2 >= x1 ? 1 : -1;
  const middleX = (x1 + x2) / 2 - side * (y2 - y1) * 0.35;
  const middleY = (y1 + y2) / 2 + side * (x2 - x1) * 0.35;
  const rest = 1 - part;
  const point = fromFlat([
    rest * rest * x1 + 2 * rest * part * middleX + part * part * x2,
    rest * rest * y1 + 2 * rest * part * middleY + part * part * y2,
  ]);
  const dx = rest * (middleX - x1) + part * (x2 - middleX);
  const dy = rest * (middleY - y1) + part * (y2 - middleY);
  return { point, angle: -degrees(Math.atan2(dy, dx)) };
}

const STEPS = 48;
export const routeLine = (from: Airport, to: Airport): Point[] =>
  Array.from({ length: STEPS + 1 }, (_, step) => onRoute(from, to, step / STEPS).point);
