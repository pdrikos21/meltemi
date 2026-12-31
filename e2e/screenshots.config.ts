import { defineConfig, devices } from "@playwright/test";

/**
 * Takes the pictures of the README: node scripts/e2e.mjs --config screenshots.config.ts
 *
 * The browser has windows this time, because the 3D cabin, the globe and the map want a real graphics card.
 * They open outside of the screen, so nobody clicks into them or closes one by accident.
 */
export default defineConfig({
  testDir: "screenshots",
  workers: 1,
  timeout: 600_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.MELTEMI_URL ?? "http://localhost:8089",
    headless: false,
    launchOptions: { args: ["--window-position=-4000,-4000"] },
    viewport: { width: 1280, height: 800 },
    locale: "en-GB",
    timezoneId: "Europe/Athens",
  },
});
