/**
 * Makes the small map of the world that the web app draws, from the public domain data of Natural Earth.
 * It is part of the project, so no map service, key or account is needed. Run it with: npm run map
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { feature } from "topojson-client";

const GREECE = "300";
const ANTARCTICA = "010";
const TO = "src/assets/map";

const require = createRequire(import.meta.url);
const atlas = JSON.parse(await readFile(require.resolve("world-atlas/countries-10m.json"), "utf8"));

/** How far apart the points of a coast must be, in degrees. Greece keeps its islands, and far away less is enough. */
function detail([x, y]) {
  if (x > 19 && x < 35 && y > 33.5 && y < 42) return 0.01;
  if (x > -25 && x < 48 && y > 27 && y < 64) return 0.1;
  return 0.25;
}

/** The file stores each point as a small step from the one before. */
function decode(arc) {
  const { scale, translate } = atlas.transform;
  let x = 0;
  let y = 0;
  return arc.map(([dx, dy]) => {
    x += dx;
    y += dy;
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
  });
}

/** Two countries share one arc, so a border that gets thinner stays the same for both. */
function thin(arc) {
  const kept = [arc[0]];
  for (const point of arc.slice(1, -1)) {
    const [x, y] = kept.at(-1);
    if (Math.hypot(point[0] - x, point[1] - y) >= detail(point)) kept.push(point);
  }
  // Three decimals are about 100 metres and two about a kilometre, which nobody can see where they are used
  return [...kept, arc.at(-1)].map((point) => {
    const parts = detail(point) < 0.1 ? 1000 : 100;
    return point.map((part) => Math.round(part * parts) / parts);
  });
}

/** Russia and Fiji reach over the end of the map. Without this, a line would run back across the whole world. */
function unfold(ring) {
  let turn = 0;
  return ring.map(([x, y], index) => {
    const step = index === 0 ? 0 : x - ring[index - 1][0];
    if (step > 180) turn -= 360;
    if (step < -180) turn += 360;
    return [Math.round((x + turn) * 1000) / 1000, y];
  });
}

const { transform: _transform, ...topology } = atlas;
const light = { ...topology, arcs: atlas.arcs.map((arc) => thin(decode(arc))) };

const features = [];
for (const country of feature(light, light.objects.countries).features) {
  if (country.id === ANTARCTICA) continue;
  const { type, coordinates } = country.geometry;
  const polygons = (type === "Polygon" ? [coordinates] : coordinates)
    // An island that lost its shape is too small to draw
    .map((polygon) => polygon.filter((ring) => new Set(ring.map(String)).size > 2).map(unfold))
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
await writeFile(`${TO}/world.json`, text);
console.log(`${TO}/world.json: ${features.length} countries, ${Math.round(text.length / 1024)} kB`);
