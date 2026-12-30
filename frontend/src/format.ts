const EUROS = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const formatPrice = (cents: number) => EUROS.format(cents / 100);

/** A price for small places: 69 euros instead of 69.00 euros. */
export const formatShortPrice = (cents: number) => formatPrice(cents).replace(/\.00$/, "");

/** Local times arrive as text, like 2027-08-13T10:00:00, and stay text, so no time zone can move them. */
export const dayOf = (localTime: string) => localTime.slice(0, 10);
export const timeOf = (localTime: string) => localTime.slice(11, 16);
export const formatDay = (day: string) => DAY.format(new Date(`${day}T00:00:00Z`));

/** Splits a day into "Sun" and "3 Jan". */
export function shortDay(day: string): { weekday: string; date: string } {
  const at = new Date(`${day}T00:00:00Z`);
  return {
    weekday: at.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
    date: at.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
  };
}

/** The day of an exact moment, as the calendar of this device shows it. */
export const formatMoment = (moment: string) =>
  new Date(moment).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** The date that the calendar of this device shows, moved by some days. */
export function localDay(offset: number, now = new Date()): string {
  return addDays(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, offset);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const pad = (part: number) => String(part).padStart(2, "0");

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours} h`, rest > 0 && `${rest} min`].filter(Boolean).join(" ");
}

/** Time left as 9:41. It reaches 0:00 only when nothing is left. */
export function formatCountdown(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
}

/** Turns 69, 69.5 or 69,50 into cents without decimal numbers in between. Returns null for anything else. */
export function parseCents(text: string): number | null {
  const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
