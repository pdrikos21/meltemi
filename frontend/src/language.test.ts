import { afterEach, expect, test } from "vitest";
import greek from "./el";
import { formatDay, formatDuration, formatList, formatPrice, formatShortPrice } from "./format";
import cities from "./greekCities";
import { speak, t } from "./language";

const SOURCE = Object.entries(
  import.meta.glob<string>("./**/*.{ts,tsx}", { eager: true, query: "?raw", import: "default" }),
)
  .filter(([file]) => !file.endsWith("/el.ts") && !file.includes(".test."))
  .map(([, text]) => text)
  .join("\n");

const slots = (text: string) => [...text.matchAll(/\{\{(\w+)/g)].map((match) => match[1]).toSorted();

afterEach(() => speak("en"));

test("every translation fills in the same values as its English text", () => {
  for (const [english, translation] of Object.entries(greek)) {
    expect(slots(translation), english).toEqual(slots(english));
  }
});

test("no translation stays behind when its text leaves the app", () => {
  // Only the API writes the names of the cities
  const unused = Object.keys(greek).filter((text) => !(text in cities) && !SOURCE.includes(`"${text}"`));
  expect(unused).toEqual([]);
});

test("Greek has its own numbers, dates and endings", async () => {
  await speak("el");
  expect(formatPrice(6_950)).toMatch(/^69,50\s\u20ac$/);
  expect(formatShortPrice(6_900)).toMatch(/^69\s\u20ac$/);
  expect(formatDay("2027-08-13")).toBe("Παρασκευή 13 Αυγούστου 2027");
  expect(formatDuration(245)).toBe("4 ώ. 5 λ.");
  expect(formatList(["5A", "5B", "5C"])).toBe("5A, 5B και 5C");
  expect(t("{{from}} to {{to}}", { from: "Ρόδος", to: "Αθήνα" })).toBe("Ρόδος προς Αθήνα");
  expect(t("{{from}} to {{to}}", { from: "Αθήνα", to: "Ρόδος" })).toBe("Αθήνα προς Ρόδο");
});
