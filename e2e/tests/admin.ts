import { expect, type Page, test } from "@playwright/test";

const EMAIL = "admin@meltemi.example";
const TEMPORARY = process.env.MELTEMI_ADMIN_PASSWORD ?? "temporary-1";
const OWN = "own-password-of-the-test-2";

async function signIn(page: Page, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email or username").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("main").getByRole("button", { name: "Sign in" }).click();
}

/** The first administrator has a temporary password. The first test that comes here replaces it. */
export async function signInAdmin(page: Page) {
  await signIn(page, OWN);
  const overview = page.getByRole("heading", { name: /^Welcome, / });
  await expect(overview.or(page.getByRole("alert"))).toBeVisible();
  if (await overview.isVisible()) return;

  await signIn(page, TEMPORARY);
  await expect(page.getByRole("heading", { name: "Choose your own password" })).toBeVisible();
  await page.getByLabel("Temporary password", { exact: true }).fill(TEMPORARY);
  await page.getByLabel("New password", { exact: true }).fill(OWN);
  await page.getByLabel("New password again", { exact: true }).fill(OWN);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(overview).toBeVisible();
}

/**
 * Signs in and adds a flight from Athens that leaves in about five hours. Returns its code.
 *
 * The sample flights of an empty database start tomorrow, so the tests that need one of today bring their own.
 */
export async function newFlight(admin: Page, to: string): Promise<string> {
  await signInAdmin(admin);
  // The code of a flight contains its hour, so a second attempt needs another one
  return addFlight(admin, to, (5 + test.info().retry) * 60, 60);
}

/** Adds a flight from Athens that leaves so many minutes from now, as an administrator who is already signed in. */
export async function addFlight(admin: Page, to: string, minutes: number, duration: number): Promise<string> {
  await admin.goto("/admin/flights/new");
  const leaves = Date.now() + minutes * 60_000;
  const local = new Date(leaves).toLocaleString("sv-SE", { timeZone: "Europe/Athens" }).slice(0, 16).replace(" ", "T");
  await admin.getByLabel("From").selectOption("ATH");
  await admin.getByLabel("To", { exact: true }).selectOption(to);
  await admin.getByLabel("Departure").fill(local);
  await admin.getByLabel("Duration in minutes").fill(String(duration));
  await admin.getByLabel("Price in euros").fill("49");
  await admin.getByRole("button", { name: "Create flight" }).click();
  const added = admin.getByText(/^Flight \w+ is in the timetable\.$/);
  await expect(added).toBeVisible();
  return (await added.innerText()).split(" ")[1] ?? "";
}
