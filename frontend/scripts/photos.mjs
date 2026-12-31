/**
 * Brings one photo for each city from Wikimedia Commons, together with the name of its photographer and its licence.
 * It writes two sizes of every photo and credits.json, which the credits page shows. Run it with: npm run photos
 *
 * It keeps the photos that are already here, so a run that stopped halfway continues where it was.
 * For a different photo, change its number below. The number is the "Page ID" in the information of the file's page.
 */
import { access, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import sharp from "sharp";

const PHOTOS = {
  hero: { place: "Santorini", page: 25773685 },
  ATH: { place: "Athens", page: 27948211 },
  SKG: { place: "Thessaloniki", page: 111940659 },
  HER: { place: "Heraklion", page: 23670112 },
  CHQ: { place: "Chania", page: 82536459 },
  RHO: { place: "Rhodes", page: 86739353 },
  JTR: { place: "Santorini", page: 177605131 },
  JMK: { place: "Mykonos", page: 101699587 },
  CFU: { place: "Corfu", page: 62851708 },
  KGS: { place: "Kos", page: 149464980 },
  ZTH: { place: "Zakynthos", page: 152164518 },
  LCA: { place: "Larnaca", page: 55240116 },
  FCO: { place: "Rome", page: 95579199 },
  MXP: { place: "Milan", page: 11566236 },
  VCE: { place: "Venice", page: 55013263 },
  LHR: { place: "London", page: 35601800 },
  DUB: { place: "Dublin", page: 42273902 },
  CDG: { place: "Paris", page: 18900094 },
  BCN: { place: "Barcelona", page: 9050140 },
  MAD: { place: "Madrid", page: 121252609 },
  LIS: { place: "Lisbon", page: 6580719 },
  AMS: { place: "Amsterdam", page: 148696966 },
  BER: { place: "Berlin", page: 5059290 },
  MUC: { place: "Munich", page: 1443071 },
  ZRH: { place: "Zurich", page: 91820342 },
  VIE: { place: "Vienna", page: 120083081 },
  PRG: { place: "Prague", page: 53724149 },
  BUD: { place: "Budapest", page: 158066571 },
  CPH: { place: "Copenhagen", page: 106656102 },
  ARN: { place: "Stockholm", page: 35883217 },
  OSL: { place: "Oslo", page: 195692593 },
  KEF: { place: "Reykjavik", page: 36346934 },
  IST: { place: "Istanbul", page: 71442817 },
  SOF: { place: "Sofia", page: 81912892 },
  BEG: { place: "Belgrade", page: 187240458 },
  DBV: { place: "Dubrovnik", page: 109841865 },
  CAI: { place: "Cairo", page: 40998161 },
  RAK: { place: "Marrakesh", page: 159810099 },
  NBO: { place: "Nairobi", page: 204257955, author: "Spartan Photography Kenya" },
  CPT: { place: "Cape Town", page: 4166033 },
  MRU: { place: "Mauritius", page: 148043211 },
  AMM: { place: "Amman", page: 2059232 },
  DXB: { place: "Dubai", page: 77350165 },
  DOH: { place: "Doha", page: 187218681 },
  DEL: { place: "Delhi", page: 89109684 },
  MLE: { place: "Maldives", page: 59560925 },
  BKK: { place: "Bangkok", page: 156207072 },
  // The page of this file says much more than a name where the author should be
  SIN: { place: "Singapore", page: 86347540, author: "Supanut Arunoprayote" },
  DPS: { place: "Bali", page: 35107303 },
  HKG: { place: "Hong Kong", page: 82284212 },
  PEK: { place: "Beijing", page: 163209963 },
  ICN: { place: "Seoul", page: 128342771 },
  HND: { place: "Tokyo", page: 140103480 },
  JFK: { place: "New York", page: 141196630 },
  YYZ: { place: "Toronto", page: 106012464 },
  MIA: { place: "Miami", page: 8821182 },
  SFO: { place: "San Francisco", page: 60353189 },
  LAX: { place: "Los Angeles", page: 1632905 },
  MEX: { place: "Mexico City", page: 28794946 },
  HAV: { place: "Havana", page: 165691170 },
  LIM: { place: "Lima", page: 146774367 },
  GIG: { place: "Rio de Janeiro", page: 134699719 },
  EZE: { place: "Buenos Aires", page: 85241886 },
  SYD: { place: "Sydney", page: 4123591 },
  MEL: { place: "Melbourne", page: 118281680 },
};

const API = "https://commons.wikimedia.org/w/api.php";
const TO = "src/assets/photos";
const CREDITS = join(TO, "credits.json");
/** What the app loads for a banner and what it loads for a card, in pixels. */
const SIZES = [
  { ending: "", width: 1600 },
  { ending: "-small", width: 960 },
];
/** Licences that let everybody use and change a photo when its author is named. FAL is the Free Art License. */
const FREE = /^(CC0|CC BY(-SA)? \d\.\d( \w+)?|FAL)$/;

/** Wikimedia asks scripts to say who they are and to go slowly. When it answers "too many", this waits and tries again. */
async function get(url) {
  for (let attempt = 1; ; attempt++) {
    let problem;
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "MeltemiPhotos/1.0 (https://github.com/pdrikos21; student project)" },
      });
      if (response.ok) return response;
      problem = `answered ${response.status}`;
      if (response.status !== 429 && response.status < 500) throw new Error(`Wikimedia ${problem} for ${url}`);
      if (attempt < 6) await wait(Number(response.headers.get("Retry-After")) || attempt * 20, problem);
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      problem = "is not reachable";
      if (attempt < 6) await wait(attempt * 5, problem);
    }
    if (attempt === 6) throw new Error(`Wikimedia ${problem}. Run the command again later, it continues from here.`);
  }
}

async function wait(seconds, reason) {
  console.log(`  Wikimedia ${reason}. Next try in ${seconds} seconds...`);
  await pause(seconds * 1000);
}

/** The name of an author without the links and the marks around it. */
const plain = (html) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replaceAll("&quot;", '"')
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ")
    .replace(/ ([,)])/g, "$1")
    .replaceAll("( ", "(")
    .trim();

/** The files of these pages, by the number of the page. Commons answers for up to 50 of them at once. */
async function describe(pages) {
  const found = new Map();
  for (let start = 0; start < pages.length; start += 50) {
    const query = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      // One of the widths that Wikimedia keeps ready. A smaller file comes as it is
      iiurlwidth: "1920",
      iiextmetadatafilter: "Artist|Attribution|LicenseShortName|LicenseUrl",
      iiextmetadatalanguage: "en",
      pageids: pages.slice(start, start + 50).join("|"),
    });
    const { query: answer } = await (await get(`${API}?${query}`)).json();
    for (const page of answer.pages) found.set(page.pageid, page);
  }
  return found;
}

function creditFor({ place, author }, { title, imageinfo: [info] }) {
  const { Artist, Attribution, LicenseShortName, LicenseUrl } = info.extmetadata;
  const credit = {
    place,
    title: title.replace(/^File:/, "").replace(/\.\w+$/, ""),
    // Some photographers write how they want to be named
    author: author ?? plain((Attribution ?? Artist)?.value ?? "").replace(/^Photo: /, ""),
    licence: LicenseShortName?.value ?? "none",
    licenceUrl: LicenseUrl?.value,
    source: info.descriptionurl,
  };
  if (!FREE.test(credit.licence) || !credit.licenceUrl) throw new Error(`${place}: "${credit.licence}" is not a free licence`);
  if (!credit.author || credit.author.length > 100) throw new Error(`${place}: write the author by hand. "${credit.author}"`);
  return credit;
}

const exists = (file) =>
  access(file).then(
    () => true,
    () => false,
  );
const filesOf = (name) => SIZES.map(({ ending }) => `${name.toLowerCase()}${ending}.webp`);

await mkdir(TO, { recursive: true });
const before = (await exists(CREDITS)) ? JSON.parse(await readFile(CREDITS, "utf8")) : {};
const known = Object.values(PHOTOS).map(({ page }) => page);
if (new Set(known).size < known.length) throw new Error("Two places have the same photo");

const pages = await describe(known);
const missing = known.filter((page) => !pages.get(page)?.imageinfo);
if (missing.length > 0) throw new Error(`Commons no longer has these pages: ${missing.join(", ")}`);
// Every licence is checked before the first photo arrives
const credits = Object.fromEntries(
  Object.entries(PHOTOS).map(([name, photo]) => [name, creditFor(photo, pages.get(photo.page))]),
);

const done = {};
for (const [name, { page }] of Object.entries(PHOTOS)) {
  const files = filesOf(name).map((file) => join(TO, file));
  const here = (await Promise.all(files.map(exists))).every(Boolean);
  if (!here || before[name]?.source !== credits[name].source) {
    const original = Buffer.from(await (await get(pages.get(page).imageinfo[0].thumburl)).arrayBuffer());
    for (const [index, { width }] of SIZES.entries()) {
      await sharp(original).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 72 }).toFile(files[index]);
    }
    const [large, small] = await Promise.all(files.map(async (file) => Math.round((await stat(file)).size / 1024)));
    console.log(`${name.padEnd(4)} ${credits[name].place.padEnd(14)} ${large} kB, ${small} kB  ${credits[name].licence}`);
    await pause(1500);
  }
  done[name] = credits[name];
  // After each photo, so a stopped run knows what it already has
  await writeFile(CREDITS, `${JSON.stringify(done, null, 2)}\n`);
}

const wanted = new Set(Object.keys(PHOTOS).flatMap(filesOf));
for (const file of await readdir(TO)) {
  if (file.endsWith(".webp") && !wanted.has(file)) await rm(join(TO, file));
}
console.log(`Photos ready: ${Object.keys(done).length} of ${known.length}`);
