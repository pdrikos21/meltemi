const setting = window.matchMedia?.("(prefers-reduced-motion: reduce)");

/** Whether the person asked their device for less movement. */
export const calm = () => setting?.matches ?? false;

/**
 * How much of the remaining way to go in this frame, from 0 to 1. The same on a slow and on a fast screen.
 * Who asked their device for less movement arrives at once.
 */
export function easing(seconds: number, speed: number): number {
  if (calm()) return 1;
  // After a pause without frames the first one would be a jump
  return 1 - Math.exp(-Math.min(seconds, 1 / 30) * speed);
}
