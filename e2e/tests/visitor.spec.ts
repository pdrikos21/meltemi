import { expect, test } from "@playwright/test";

test("a visitor starts a simulation and sees that Meltemi keeps its promises", async ({ page }) => {
  await page.goto("/simulation");
  await page.getByRole("button", { name: "Launch: Two travellers, one seat" }).click();
  await expect(page.getByText("Meltemi kept every promise")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("220 of 220 seats")).toBeVisible();
});

test("Meltemi speaks Greek and remembers it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /ελληνικά/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Μία θέση. Ένας επιβάτης.");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "el");
});

test("an address that does not exist and a shared address both work after a reload", async ({ page }) => {
  await page.goto("/nothing/here");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/live");
  await expect(page.getByRole("heading", { name: "In the air now" })).toBeVisible();
});
