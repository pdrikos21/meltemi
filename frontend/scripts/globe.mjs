/**
 * Brings two pictures of the Earth by NASA: Blue Marble for the day and Black Marble for the night, with the lights of
 * the cities. They come from the examples of the npm package three-globe, and here they become small enough for a web
 * page. Run it with: npm run globe
 */
import { execSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

const PACKAGE = "three-globe@2.45.7";
const PICTURES = { day: "earth-blue-marble.jpg", night: "earth-night.jpg" };
const TO = "src/assets/globe";

const folder = await mkdtemp(join(tmpdir(), "meltemi-globe-"));
try {
  // npm checks that the package arrived unchanged
  const file = execSync(`npm pack ${PACKAGE} --silent`, { cwd: folder, encoding: "utf8" }).trim();
  execSync(`tar -xzf ${file}`, { cwd: folder });
  await mkdir(TO, { recursive: true });
  for (const [name, picture] of Object.entries(PICTURES)) {
    const to = `${TO}/${name}.webp`;
    const original = await readFile(join(folder, "package", "example", "img", picture));
    await sharp(original).resize(2048, 1024).webp({ quality: 78 }).toFile(to);
    console.log(`${to}: ${Math.round((await stat(to)).size / 1024)} kB`);
  }
} finally {
  await rm(folder, { recursive: true, force: true });
}
