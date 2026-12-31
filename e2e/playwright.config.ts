import { defineConfig, devices } from "@playwright/test";

/** Started by scripts/e2e.mjs, which gives the tests a Meltemi of their own with an empty database. */
export default defineConfig({
  testDir: "tests",
  // The administrator counts the sold seats, so nobody else may buy at the same moment
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.MELTEMI_URL ?? "http://localhost:8089",
    locale: "en-GB",
    timezoneId: "Europe/Athens",
    // What the browser saw, only when a test failed
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "computer", use: { ...devices["Desktop Chrome"] } },
    // A passenger with a phone does the whole journey too
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: "booking.spec.ts" },
  ],
});
