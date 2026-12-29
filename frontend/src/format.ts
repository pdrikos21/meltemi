const EUROS = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const formatPrice = (cents: number) => EUROS.format(cents / 100);

/** Local times arrive as text, like 2027-08-13T10:00:00, and stay text, so no time zone can move them. */
export const dayOf = (localTime: string) => localTime.slice(0, 10);
export const timeOf = (localTime: string) => localTime.slice(11, 16);
export const formatDay = (day: string) => DAY.format(new Date(`${day}T00:00:00Z`));

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours} h`, rest > 0 && `${rest} min`].filter(Boolean).join(" ");
}

/** Turns 69, 69.5 or 69,50 into cents without decimal numbers in between. Returns null for anything else. */
export function parseCents(text: string): number | null {
  const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
