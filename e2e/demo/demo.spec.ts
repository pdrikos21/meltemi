import { AxeBuilder } from "@axe-core/playwright";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { day, hold, openPayment, pay, seat } from "../tests/people";

/** Everything that must not happen: a file that is missing, a question to another address, or an error on the page. */
let problems: string[];

test.beforeEach(async ({ context, baseURL }) => {
  problems = [];
  await context.addInitScript(() => {
    // An empty tab has no storage yet
    if (location.protocol === "http:") localStorage.setItem("meltemi.cabin", "2D");
  });
  context.on("request", (request) => {
    const address = request.url();
    if (/^https?:/.test(address) && !address.startsWith(baseURL ?? "")) problems.push(`asked ${address}`);
  });
  context.on("response", (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
  });
  context.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text().slice(0, 300));
  });
  context.on("weberror", (error) => problems.push(String(error.error())));
});

test.afterEach(() => expect(problems).toEqual([]));

async function enter(page: Page, as: "a passenger" | "an administrator") {
  await page.goto("login");
  await page.getByRole("button", { name: `Enter as ${as}` }).click();
  await expect(page.getByRole("button", { name: `Enter as ${as}` })).toHaveCount(0);
}

/** Invented passengers have the others. */
const freeSeat = async (page: Page) =>
  (await page.locator("[data-seat]:not([aria-disabled])").nth(9).getAttribute("data-seat")) ?? "";

async function openSeats(page: Page, to: string, date: string) {
  await page.goto(`./?${new URLSearchParams({ from: "ATH", to, date })}`);
  await page
    .getByRole("link", { name: /^Choose a seat on/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Choose your seat" })).toBeVisible();
}

test("a visitor enters with one press, buys a seat and finds the ticket after a reload", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByText("Demo, it runs in your browser.")).toBeVisible();
  await enter(page, "a passenger");
  await openSeats(page, "HER", day(6));
  const number = await freeSeat(page);
  await hold(page, number);
  await openPayment(page, "AB1234567");
  const code = await pay(page);
  await expect(page.getByRole("img", { name: /^QR code/ })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);

  await page.reload();
  await expect(page.getByText(code)).toBeVisible();
  await page.goto("bookings");
  await expect(page.getByRole("link", { name: /^Ticket/ })).toHaveCount(3);

  // Of the two trips that wait for every visitor, one leaves within a day
  await page.getByLabel("Order").selectOption({ label: "Oldest booking first" });
  await page.getByRole("link", { name: /^Ticket/ }).nth(1).click();
  await page.getByRole("button", { name: /^Check in for seat/ }).click();
  await expect(page.getByText(/^Checked in: /)).toBeVisible();

  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.getByRole("link", { name: "Look around without an account" })).toBeVisible();
});

async function newAccount(context: BrowserContext, name: string, passport: string) {
  const page = await context.newPage();
  await page.goto("./");
  // A new tab starts with the person of the last one
  const menu = page.getByRole("button", { name: /^Menu of/ });
  const welcome = page.getByRole("link", { name: "Look around without an account" });
  await expect(menu.or(welcome)).toBeVisible();
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(welcome).toBeVisible();
  }
  await page.goto("register");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(`${name.split(" ")[0]}@example.com`);
  await page.getByLabel("Username").fill(name.split(" ")[0] ?? "");
  await page.getByLabel("Passport").fill(passport);
  await page.getByLabel("Password", { exact: true }).fill("password-of-a-test-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Where to next?" })).toBeVisible();
  return page;
}

test("two people in two tabs want the same seat, and one of them gets it", async ({ context }) => {
  const nikos = await newAccount(context, "Nikos Pappas", "NP1111111");
  const anna = await newAccount(context, "Anna Georgiou", "AG2222222");
  await openSeats(nikos, "LHR", day(5));
  await openSeats(anna, "LHR", day(5));
  const number = await freeSeat(nikos);
  await Promise.all([seat(nikos, number).click(), seat(anna, number).click()]);
  const names = async () => [
    (await seat(nikos, number).getAttribute("aria-label")) ?? "",
    (await seat(anna, number).getAttribute("aria-label")) ?? "",
  ];
  await expect
    .poll(async () => (await names()).map((name) => /selected|held/.exec(name)?.[0]).toSorted())
    .toEqual(["held", "selected"]);
  // Each tab keeps its own person, also after a reload
  await nikos.reload();
  await expect(nikos.getByRole("button", { name: "Menu of Nikos Pappas" })).toBeVisible();
});

test("an administrator sees the airline, and the simulation keeps every promise", async ({ page }) => {
  test.slow();
  await enter(page, "an administrator");
  await expect(page.getByText("Sales and refunds since the first day")).toBeVisible();
  await page.goto("admin/control");
  await page.getByRole("button", { name: "60 times as fast" }).click();
  await expect(page.getByText("Simulated time in Athens:")).toBeVisible();
  await page.goto("simulation");
  for (const scenario of ["Two travellers, one seat", "A thousand people, one flight"]) {
    await page.getByRole("button", { name: `Launch: ${scenario}` }).click();
    await expect(page.getByText("Meltemi kept every promise")).toBeHidden();
    await expect(page.getByText("Meltemi kept every promise")).toBeVisible({ timeout: 40_000 });
  }
});

test("the pages of the demo have no mistakes that a program can find", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["./", "login", "status", "live", "check/unknown"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Demo, it runs in your browser.")).toBeVisible();
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`);
    expect.soft(found, path).toEqual([]);
  }
});
