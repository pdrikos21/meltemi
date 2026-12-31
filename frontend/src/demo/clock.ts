import { localTime } from "../format";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** How far the airline may run ahead of the real time, as in WorldClock.java. */
const MAX_AHEAD = 7 * DAY;
const SPEEDS = [1, 10, 60];

/** One moment and a speed. Every other moment of the airline follows from them, so nothing has to tick. */
export type WorldSetting = { realAt: number; worldAt: number; speed: number };
export const REAL_TIME: WorldSetting = { realAt: 0, worldAt: 0, speed: 1 };

/** The time of the airline at a real moment. */
export const worldNow = ({ realAt, worldAt, speed }: WorldSetting, real: number) =>
  Math.min(worldAt + (real - realAt) * speed, real + MAX_AHEAD);

/** At the limit the airline can only go on as fast as the real time. */
export const worldSpeed = (setting: WorldSetting, real: number) =>
  worldNow(setting, real) === real + MAX_AHEAD ? 1 : setting.speed;

/** The new speed starts from the time that the airline has reached, so its clocks never jump. */
export const withSpeed = (setting: WorldSetting, real: number, speed: number): WorldSetting | null =>
  SPEEDS.includes(speed) ? { realAt: real, worldAt: worldNow(setting, real), speed } : null;

/** The moment when the clocks of a time zone show this, for example 2027-08-13T14:05. */
export function momentOf(local: string, timeZone: string): number {
  const asUtc = Date.parse(`${local.slice(0, 16)}Z`);
  const ahead = (moment: number) => Date.parse(`${localTime(moment, timeZone)}Z`) - moment;
  // The second look is for the days when the clocks change
  return asUtc - ahead(asUtc - ahead(asUtc));
}

/** Like the API writes it: 2027-08-13T14:05:00. */
export const localText = (moment: number, timeZone: string) => `${localTime(moment, timeZone)}:00`;

export const instantText = (moment: number) => new Date(moment).toISOString();
