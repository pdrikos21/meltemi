import { language, t } from "./language";

/** Everything that a language writes in its own way. Making a formatter is slow, so each one is made once. */
function formatsOf(locale: string, moneyLocale = locale) {
  const day = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  const money = { style: "currency", currency: "EUR" } as const;
  return {
    price: new Intl.NumberFormat(moneyLocale, money),
    shortPrice: new Intl.NumberFormat(moneyLocale, { ...money, trailingZeroDisplay: "stripIfInteger" }),
    number: new Intl.NumberFormat(locale),
    percent: new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }),
    list: new Intl.ListFormat(locale),
    day: day({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    weekday: day({ weekday: "short" }),
    date: day({ day: "numeric", month: "short" }),
    // In the time zone of the device
    moment: new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }),
    // The airline counts its days at its hub
    hubClock: new Intl.DateTimeFormat(locale, {
      timeZone: "Europe/Athens",
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }),
  };
}

const FORMATS = { en: formatsOf("en-GB", "en-IE"), el: formatsOf("el-GR") };
const formats = () => FORMATS[language()];

export const formatPrice = (cents: number) => formats().price.format(cents / 100);
export const formatNumber = (number: number) => formats().number.format(number);
export const formatPercent = (part: number) => formats().percent.format(part);
/** 5A, 5B and 5C */
export const formatList = (items: string[]) => formats().list.format(items);

/** A price for small places: 69 euros instead of 69.00 euros. */
export const formatShortPrice = (cents: number) => formats().shortPrice.format(cents / 100);

/** Local times arrive as text, like 2027-08-13T10:00:00, and stay text, so no time zone can move them. */
export const dayOf = (localTime: string) => localTime.slice(0, 10);
export const timeOf = (localTime: string) => localTime.slice(11, 16);
export const formatDay = (day: string) => formats().day.format(new Date(`${day}T00:00:00Z`));

/** Says that a flight lands on another day than it leaves, or nothing. Both times are on the clocks of their own city. */
export function landingDay(departure: string, arrival: string): string {
  const days = Math.round((Date.parse(dayOf(arrival)) - Date.parse(dayOf(departure))) / 86_400_000);
  if (days === 0) return "";
  if (days === 1) return t("next day");
  // Over the Pacific, a clock can even show the day before
  return days === -1 ? t("the day before") : t("{{number}} days later", { number: days });
}

/** 23:35 to 18:05, next day */
export function formatTimes({ departure, arrival }: { departure: string; arrival: string }): string {
  const times = t("{{start}} to {{end}}", { start: timeOf(departure), end: timeOf(arrival) });
  return [times, landingDay(departure, arrival)].filter(Boolean).join(", ");
}

/** Splits a day into "Sun" and "3 Jan". */
export function shortDay(day: string): { weekday: string; date: string } {
  const at = new Date(`${day}T00:00:00Z`);
  return {
    weekday: formats().weekday.format(at),
    date: formats().date.format(at),
  };
}

/** The day of an exact moment, as the calendar of this device shows it. */
export const formatMoment = (moment: string) => formats().moment.format(new Date(moment));

/** Shows moments on the clocks of a city. Swedish writes them like the API does: 2027-08-13 14:05. */
const cityClocks = new Map<string, Intl.DateTimeFormat>();

/** A moment as the clocks of a time zone show it, like 2027-08-13T14:05. */
export function localTime(moment: number, timeZone: string): string {
  const clock =
    cityClocks.get(timeZone) ?? new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "short" });
  cityClocks.set(timeZone, clock);
  return clock.format(moment).replace(" ", "T");
}

/** The sign of a speed, as in x60, but with the real multiplication sign. */
export const TIMES = "\u00d7";

/** A moment as the clocks in Athens show it, like Thu 31 Dec, 14:05:09. */
export const formatHubClock = (milliseconds: number) => formats().hubClock.format(milliseconds);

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
  return [hours > 0 && t("{{hours}} h", { hours }), rest > 0 && t("{{minutes}} min", { minutes: rest })]
    .filter(Boolean)
    .join(" ");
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
