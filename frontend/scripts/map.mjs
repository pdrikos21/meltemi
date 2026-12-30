/**
 * Makes the small map of Europe that the web app draws, from the public domain data of Natural Earth.
 * It is part of the project, so no map service, key or account is needed. Run it with: npm run map
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { bboxClip } from "@turf/bbox-clip";
import { feature } from "topojson-client";

// From Ireland to Cyprus, with some space around
const AREA = [-25, 27, 48, 64];
const GREECE = "300";
const TO = "src/assets/map";

const require = createRequire(import.meta.url);
const atlas = JSON.parse(await readFile(require.resolve("world-atlas/countries-10m.json"), "utf8"));

/** Three decimals are about 100 metres, which nobody can see on this map. Points that become equal are dropped. */
function round(ring) {
  const points = ring.map((point) => point.map((part) => Math.round(part * 1000) / 1000));
  return points.filter(([x, y], index) => index === 0 || x !== points[index - 1][0] || y !== points[index - 1][1]);
}

/** Far from Greece the coast needs less detail, so it keeps only points that are some distance apart. */
function thin(ring, distance) {
  const kept = [ring[0]];
  for (const point of ring.slice(1, -1)) {
    const [x, y] = kept.at(-1);
    if (Math.hypot(point[0] - x, point[1] - y) >= distance) kept.push(point);
  }
  return [...kept, ring[0]];
}

const near = ([x, y]) => x > 19 && x < 35 && y > 33.5 && y < 42;

const features = [];
for (const country of feature(atlas, atlas.objects.countries).features) {
  const { type, coordinates } = bboxClip(country, AREA).geometry;
  const polygons = (type === "Polygon" ? [coordinates] : coordinates)
    .map((polygon) => polygon.map((ring) => round(thin(ring, ring.some(near) ? 0.01 : 0.1))))
    // An island that lost its shape is too small to draw
    .map((polygon) => polygon.filter((ring) => ring.length > 3))
    .filter((polygon) => polygon.length > 0);
  if (polygons.length === 0) continue;
  features.push({
    type: "Feature",
    properties: { greece: country.id === GREECE },
    geometry: { type: "MultiPolygon", coordinates: polygons },
  });
}

await mkdir(TO, { recursive: true });
const text = JSON.stringify({ type: "FeatureCollection", features });
await writeFile(`${TO}/europe.json`, text);
console.log(`${TO}/europe.json: ${features.length} countries, ${Math.round(text.length / 1024)} kB`);
