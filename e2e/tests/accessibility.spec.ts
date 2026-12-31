import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { signInAdmin } from "./admin";
import { cancel, day, freeSeat, hold, newBrowser, newPassenger, openPayment, openSeats, pay, refusalsOf } from "./people";

/** Looks for the mistakes that a program can find: names, contrast, keyboard. The rest needs a person. */
async function expectNoMistakes(page: Page) {
  // Half transparent text of an animation would count as too pale
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`);
  expect.soft(found, page.url()).toEqual([]);
}

test("the screens of a visitor", async ({ page }) => {
  test.slow();
  const refusals = refusalsOf(page);
  for (const path of ["/", "/login", "/register", "/live", "/simulation", "/status", "/credits"]) {
    await page.goto(path);
    await expectNoMistakes(page);
  }
  expect(refusals).toEqual([]);
});

test("the screens of a passenger", async ({ browser }) => {
  test.slow();
  const { page, passport } = await newPassenger(browser, "Anna Georgiou");
  const refusals = refusalsOf(page);
  await expectNoMistakes(page);
  await page.goto("/map");
  await expectNoMistakes(page);
  await openSeats(page, "RHO", day(8));
  await hold(page, await freeSeat(page));
  await expectNoMistakes(page);
  await openPayment(page, passport);
  await expectNoMistakes(page);
  const code = await pay(page);
  await expectNoMistakes(page);
  await page.goto("/bookings");
  await expectNoMistakes(page);
  await cancel(page, code);
  expect(refusals).toEqual([]);
});

test("the screens of an administrator", async ({ browser }) => {
  test.slow();
  const page = await newBrowser(browser);
  const refusals = refusalsOf(page);
  await signInAdmin(page);
  for (const path of ["/", "/admin/flights", "/admin/control", "/admin/flights/new", "/admin/users/new"]) {
    await page.goto(path);
    await expectNoMistakes(page);
  }
  expect(refusals).toEqual([]);
});
