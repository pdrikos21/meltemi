import { Color, Vector3 } from "three";

type Palette = { top: string; horizon: string; bright: string; shade: string; below: string; sun: string };

const DAY: Palette = { top: "#1f62cf", horizon: "#cfe7ff", bright: "#ffffff", shade: "#a9c0e2", below: "#4f8fd0", sun: "#fff6df" };
const GOLDEN: Palette = { top: "#33539c", horizon: "#ffc58a", bright: "#ffdcb4", shade: "#a57f9a", below: "#5f5f92", sun: "#ffb35c" };
const NIGHT: Palette = { top: "#030817", horizon: "#15244c", bright: "#33456f", shade: "#0b1430", below: "#060d22", sun: "#dfe8ff" };

export type Daylight = Record<keyof Palette, Color> & {
  /** where the sun or the moon stands, seen from a window on the right */
  direction: Vector3;
  /** from 0 at noon to 1 at midnight */
  night: number;
};

const between = (from: Palette, to: Palette, share: number) =>
  Object.fromEntries(
    (Object.keys(from) as (keyof Palette)[]).map((part) => [part, new Color(from[part]).lerp(new Color(to[part]), share)]),
  ) as Record<keyof Palette, Color>;

const share = (value: number, low: number, high: number) => Math.min(1, Math.max(0, (value - low) / (high - low)));

/** The light outside at an hour of the day, for example 18.5. The sun rises at half past six and sets 13 hours later. */
export function daylight(hour: number): Daylight {
  // 1 at noon, 0 at sunrise and sunset, below 0 at night
  const height = Math.sin((Math.PI * (hour - 6.5)) / 13);
  const night = hour < 6.5 || hour > 19.5 ? share(Math.min(Math.abs(hour - 6.5), Math.abs(hour - 19.5)), 0.2, 1.4) : 0;
  const colours = night > 0 ? between(GOLDEN, NIGHT, night) : between(GOLDEN, DAY, share(height, 0.12, 0.5));
  // At night the moon takes the place of the sun
  const angle = night > 0.5 ? 0.32 : Math.max(0.03, height * 1.05);
  const side = 0.42;
  return {
    ...colours,
    night,
    direction: new Vector3(Math.cos(angle) * Math.cos(side), Math.sin(angle), -Math.cos(angle) * Math.sin(side)),
  };
}
