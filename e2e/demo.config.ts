import { defineConfig, devices } from "@playwright/test";

const ADDRESS = "http://localhost:4173/meltemi/";

/**
 * The demo of GitHub Pages: npx playwright test --config demo.config.ts
 *
 * It needs no Docker. The server only hands out files, as GitHub Pages does, and everything else happens in the browser.
 */
export default defineConfig({
  testDir: "demo",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: ADDRESS,
    locale: "en-GB",
    timezoneId: "Europe/Athens",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run build:demo && npx vite preview --mode demo",
    cwd: "../frontend",
    url: ADDRESS,
    timeout: 180_000,
  },
});
