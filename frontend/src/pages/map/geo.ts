import type { Airport } from "../../api";

export type Point = [longitude: number, latitude: number];
/** What this file needs to know about an airport */
type Place = Pick<Airport, "longitude" | "latitude">;

const EARTH_RADIUS_KM = 6371;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (angle: number) => (angle * 180) / Math.PI;

export const pointOf = ({ longitude, latitude }: Place): Point => [longitude, latitude];

/** The angle between two places, as the centre of the earth sees them. */
function angleBetween(from: Place, to: Place): number {
  const latitude = radians(to.latitude - from.latitude);
  const longitude = radians(to.longitude - from.longitude);
  const half =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(longitude / 2) ** 2;
  return 2 * Math.asin(Math.sqrt(half));
}

/** The shortest way over the surface of the earth. */
export const distanceKm = (from: Place, to: Place) => EARTH_RADIUS_KM * angleBetween(from, to);

/** A part of the shortest way, 0 at the origin and 1 at the destination. */
export function onTheWay(from: Place, to: Place, part: number): Point {
  const angle = angleBetween(from, to);
  if (angle === 0) return pointOf(from);
  const start = Math.sin((1 - part) * angle) / Math.sin(angle);
  const end = Math.sin(part * angle) / Math.sin(angle);
  const across = (place: Place) => Math.cos(radians(place.latitude));
  const x =
    start * across(from) * Math.cos(radians(from.longitude)) + end * across(to) * Math.cos(radians(to.longitude));
  const y =
    start * across(from) * Math.sin(radians(from.longitude)) + end * across(to) * Math.sin(radians(to.longitude));
  const z = start * Math.sin(radians(from.latitude)) + end * Math.sin(radians(to.latitude));
  // Counted from the origin, so a line over the Pacific does not jump to the other side of the map
  const turned = degrees(Math.atan2(y, x)) - from.longitude;
  return [from.longitude + (((turned + 540) % 360) - 180), degrees(Math.atan2(z, Math.hypot(x, y)))];
}

// The map stretches the north, so the angle of the plane is measured on the flat map and not in degrees
const height = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + radians(latitude) / 2));

/**
 * A place on the drawn route.
 *
 * <p>It is the shortest way, which looks like a curve on a flat map. Real flights also follow airways and winds,
 * which this project does not know.
 *
 * @returns the point, and how far the nose of the plane turns clockwise from the east
 */
export function onRoute(from: Place, to: Place, part: number): { point: Point; angle: number } {
  const [x1, y1] = onTheWay(from, to, Math.max(0, part - 0.005));
  const [x2, y2] = onTheWay(from, to, Math.min(1, part + 0.005));
  return {
    point: onTheWay(from, to, part),
    angle: -degrees(Math.atan2(height(y2) - height(y1), radians(x2 - x1))),
  };
}

const STEPS = 64;
export const routeLine = (from: Place, to: Place): Point[] =>
  Array.from({ length: STEPS + 1 }, (_, step) => onTheWay(from, to, step / STEPS));
