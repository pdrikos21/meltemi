import { useQuery } from "@tanstack/react-query";
import { fetchWorld, type World } from "./api";
import { localDay } from "./format";
import { useTime } from "./time";

/** What the API said about the time of the airline, with the moment when it arrived on the clock of this device. */
export type Reading = World & { receivedAt: number };

export const WORLD_KEY = ["world"];

export const readingOf = (world: World): Reading => ({ ...world, receivedAt: Date.now() });

/** The time of the airline at a moment of this device, in milliseconds. A wrong clock on the device does not matter. */
export const worldTime = (reading: Reading, device = Date.now()) =>
  Date.parse(reading.now) + (device - reading.receivedAt) * reading.speed;

/** How far the airline is ahead of the real time, in milliseconds. */
export const aheadOf = (reading: Reading, device = Date.now()) =>
  worldTime(reading, device) - (Date.parse(reading.realNow) + device - reading.receivedAt);

/** The time of the airline. While it passes fast, somebody can change the speed at any moment, so it asks more often. */
export function useWorld() {
  return useQuery({
    queryKey: WORLD_KEY,
    queryFn: async ({ signal }) => readingOf(await fetchWorld(signal)),
    refetchInterval: (query) => ((query.state.data?.speed ?? 1) > 1 ? 5_000 : 30_000),
  });
}

/** The time of the airline, once every second. Use it in small components, because they draw themselves again. */
export function useWorldTime(): number {
  const time = useTime();
  const { data } = useWorld();
  return data ? worldTime(data, time) : time;
}

/** How often to read flights again. They move on by time alone, and fast time moves them every few seconds. */
export const useRefresh = () => ((useWorld().data?.speed ?? 1) > 1 ? 2_000 : 15_000);

/**
 * The date of the airline, moved by some days. A passenger searches the days that the airline still has in front of it.
 * Without an answer of the API it is the date of this device.
 */
export function useDay(): (offset: number) => string {
  const { data } = useWorld();
  return (offset) => localDay(offset, new Date(data ? worldTime(data) : Date.now()));
}
