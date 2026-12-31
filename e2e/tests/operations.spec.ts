import { expect, test } from "@playwright/test";
import { newFlight } from "./admin";
import { newBrowser, newPassenger } from "./people";

test("an administrator delays a flight, and a visitor without an account sees it", async ({ browser }) => {
  const admin = await newBrowser(browser);
  const code = await newFlight(admin, "ZTH");
  await admin.goto("/admin/control");
  await admin.getByRole("button", { name: `Change ${code}` }).click();
  await admin.getByLabel("Delay in minutes").fill("45");
  await admin.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByText(`The changes of ${code} were saved.`)).toBeVisible();

  const visitor = await newBrowser(browser);
  await visitor.goto(`/flights/${code}`);
  await expect(visitor.getByText(/45 min/).first()).toBeVisible();
});

test("the screens and the API of an administrator are closed to a passenger", async ({ browser }) => {
  const { page } = await newPassenger(browser, "Petros Alexiou");
  await page.goto("/admin/control");
  await expect(page.getByRole("heading", { name: "Control room" })).toHaveCount(0);
  const status = await page.evaluate(async () => (await fetch("/api/v1/admin/flights")).status);
  expect(status).toBe(403);
});
