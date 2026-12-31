export type Side = "right" | "left";
/** @property x, y where the map draws the place, in pixels */
export type Spot = { code: string; x: number; y: number; name: string };

const DOT = 8;
const HEIGHT = 30;
/** About the width of a name. A little too wide is better than two names that touch */
const widthOf = (name: string) => name.length * 8 + 40;

type Box = { left: number; right: number; top: number; bottom: number };
const touch = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Decides which cities show their name, and on which side of the dot.
 *
 * <p>Sixty names do not fit on a map of the world. A name that would cover another name or another dot
 * tries the other side, and then stays hidden until somebody zooms in or points at the dot.
 *
 * @param spots the most important first
 * @param room how wide the map is, because a name that leaves the picture helps nobody
 */
export function placeNames(spots: Spot[], room: number): Map<string, Side> {
  const dots = spots.map(({ x, y }): Box => ({ left: x - DOT, right: x + DOT, top: y - DOT, bottom: y + DOT }));
  const taken: Box[] = [];
  const sides = new Map<string, Side>();
  for (const [index, { code, x, y, name }] of spots.entries()) {
    const width = widthOf(name);
    const boxOf = (side: Side): Box => {
      const start = side === "right" ? x + DOT : x - DOT - width;
      return { left: start, right: start + width, top: y - HEIGHT / 2, bottom: y + HEIGHT / 2 };
    };
    const inside = (["right", "left"] as const).filter((side) => boxOf(side).left >= 0 && boxOf(side).right <= room);
    const free = inside.find((side) => {
      const box = boxOf(side);
      return !taken.some((other) => touch(box, other)) && !dots.some((dot, at) => at !== index && touch(box, dot));
    });
    // The first name is the chosen city, which everybody must be able to read
    const side = free ?? (index === 0 ? (inside[0] ?? "right") : undefined);
    if (!side) continue;
    taken.push(boxOf(side));
    sides.set(code, side);
  }
  return sides;
}
