import { useEffect, useState } from "react";

/** From here on a countdown is red and screen readers hear about it. */
export const LAST_MINUTE = 60_000;

/** The current time, once every second. Use it in small components, because they draw themselves again each time. */
export function useTime(): number {
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return time;
}
