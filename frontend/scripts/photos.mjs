/**
 * Turns the pictures of frontend/photos into small WebP files that the web app shows.
 * A photo called skg.png replaces the drawing of Thessaloniki. Run it with: npm run photos
 */
import { mkdir, readdir, stat } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import sharp from "sharp";

const NAMES = ["hero", "ath", "skg", "her", "chq", "rho", "jtr", "lca", "fco", "lhr"];
const FROM = "photos";
const TO = "src/assets/photos";

await mkdir(FROM, { recursive: true });
await mkdir(TO, { recursive: true });
const files = (await readdir(FROM)).filter((file) => /\.(png|jpe?g|webp|avif)$/i.test(file));

for (const file of files) {
  const name = basename(file, extname(file)).toLowerCase();
  if (!NAMES.includes(name)) {
    console.log(`Skipped ${file}. Use one of these names: ${NAMES.join(", ")}`);
    continue;
  }
  const target = join(TO, `${name}.webp`);
  // Wide enough for a banner on a large screen, and never larger than the original
  await sharp(join(FROM, file)).rotate().resize({ width: 2000, withoutEnlargement: true }).webp({ quality: 76 }).toFile(target);
  console.log(`${file} -> ${target} (${Math.round((await stat(target)).size / 1024)} kB)`);
}
console.log(files.length === 0 ? `Put your pictures in frontend/${FROM} first.` : "Done.");
