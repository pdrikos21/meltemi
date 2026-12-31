import { expect, test } from "vitest";
import credits from "../assets/photos/credits.json";
import greekCities from "../greekCities";
import { photoUrl } from "./Photo";

/** The enum of the API is the only list of the airports, so a new one is missed here first. */
const [java] = Object.values(
  import.meta.glob<string>("../../../backend/src/main/java/**/Airport.java", { eager: true, query: "?raw", import: "default" }),
);
const airports = [...java!.matchAll(/^ {4}([A-Z]{3})\("([^"]+)"/gm)].map(([, code, city]) => [code!, city!] as const);

test("every city has its photo and its Greek name", () => {
  const { hero, ...cities } = credits;
  expect(hero.place).toBe("Santorini");
  expect(Object.entries(cities).map(([code, { place }]) => [code, place])).toEqual(airports);
  for (const name of Object.keys(credits)) {
    expect(photoUrl(name), name).toBeTruthy();
    expect(photoUrl(name, "-small"), name).toBeTruthy();
  }
  expect(Object.keys(greekCities).toSorted()).toEqual(airports.map(([, city]) => city).toSorted());
});

test("every photo names its author and a licence that lets us use it", () => {
  for (const { place, title, author, licence, licenceUrl, source } of Object.values(credits)) {
    expect(licence, place).toMatch(/^(CC0|CC BY|FAL)/);
    expect(licenceUrl, place).toMatch(/^https?:\/\//);
    expect(source, place).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    expect(title && author, place).toBeTruthy();
    expect(author, place).not.toMatch(/[<>]/);
  }
});
