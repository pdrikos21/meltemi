/**
 * Runs the tests of the folder e2e in a real browser, against a whole Meltemi in Docker with an empty database.
 *
 *   node scripts/e2e.mjs                    all of them
 *   node scripts/e2e.mjs last-seat          only the files with this name
 *
 * The first time needs this in the folder e2e: npm install && npx playwright install chromium
 */
import { randomBytes } from "node:crypto";
import path from "node:path";
import { root, say, show, stackOf } from "./stack.mjs";

const PORT = 8089;
// The first administrator of this run. The tests replace it, as a person has to
const password = `first-${randomBytes(9).toString("hex")}-1`;
const stack = stackOf("meltemi-e2e", PORT, {
  MELTEMI_ADMIN_EMAIL: "admin@meltemi.example",
  MELTEMI_ADMIN_PASSWORD: password,
});

let code = 1;
try {
  await stack.start();
  say("Starting the browser");
  const folder = path.join(root, "e2e");
  const playwright = path.join(folder, "node_modules", "@playwright", "test", "cli.js");
  code = await show(process.execPath, [playwright, "test", ...process.argv.slice(2)], {
    cwd: folder,
    env: { ...process.env, MELTEMI_URL: `http://localhost:${PORT}`, MELTEMI_ADMIN_PASSWORD: password },
  });
  if (code !== 0) console.error(await stack.logs());
} catch (error) {
  console.error(error.stderr || error.message);
  console.error(await stack.logs());
} finally {
  await stack.remove();
}
process.exit(code ?? 1);
