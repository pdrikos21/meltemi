import { expect, type Page, test } from "@playwright/test";
import { addFlight, signInAdmin } from "../tests/admin";
import { cancel, day, hold, newBrowser, newPassenger, openPayment, openSeats, pay, refusalsOf } from "../tests/people";

const FOLDER = process.env.MELTEMI_PICTURES ?? "../docs/images";

/** Where the aircraft of the pictures go: city, minutes until the departure, minutes in the air. */
const FLIGHTS: [string, number, number][] = [
  ["LHR", 8, 240],
  ["CDG", 10, 200],
  ["FCO", 12, 120],
  ["BER", 14, 175],
  ["MAD", 16, 225],
  ["IST", 18, 80],
  ["CAI", 20, 120],
  ["DXB", 22, 275],
  ["VIE", 24, 135],
  // These two are still at their gates when the pictures are taken
  ["ZRH", 125, 165],
  ["OSL", 170, 225],
];
/** So many minutes pass for the airline while the test waits as many seconds */
const AHEAD = 100;

async function picture(page: Page, name: string, fullPage = false) {
  // Photos, fonts and the first frames of the 3D parts need a moment
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(3_000);
  await page.screenshot({ path: `${FOLDER}/${name}.jpg`, type: "jpeg", quality: 82, fullPage });
}

test("the pictures of the README", async ({ browser }) => {
  const admin = await newBrowser(browser);
  const refused = [refusalsOf(admin)];
  await signInAdmin(admin);
  for (const [city, minutes, duration] of FLIGHTS) await addFlight(admin, city, minutes, duration);

  // Maria chooses two seats, keeps one and gets her boarding pass
  const maria = await newPassenger(browser, "Maria Papadaki");
  refused.push(refusalsOf(maria.page));
  await maria.page.emulateMedia({ reducedMotion: "reduce" });
  await openSeats(maria.page, "HER", day(6));
  await hold(maria.page, "12A");
  await hold(maria.page, "12B");
  // A computer without a graphics card shows only the flat cabin
  const cabin3D = maria.page.getByRole("button", { name: "3D", exact: true });
  if (await cabin3D.isVisible()) {
    await cabin3D.click();
    await maria.page.waitForTimeout(4_000);
  }
  await picture(maria.page, "cabin");
  if (await cabin3D.isVisible()) await maria.page.getByRole("button", { name: "2D", exact: true }).click();
  await maria.page.getByRole("button", { name: "Release 12B" }).click();
  await openPayment(maria.page, maria.passport);
  await pay(maria.page);
  await picture(maria.page, "boarding-pass");
  // One more ticket comes back, so the administrator has a refund to count
  await openSeats(maria.page, "HER", day(6));
  await hold(maria.page, "15C");
  await openPayment(maria.page, maria.passport);
  await cancel(maria.page, await pay(maria.page));

  // More than an hour and a half passes in as many seconds, and the new flights take off
  await admin.goto("/admin/control");
  await admin.getByRole("button", { name: "60 times as fast" }).click();
  await admin.waitForTimeout(AHEAD * 1_000);
  await admin.getByRole("button", { name: "1 times as fast" }).click();
  await admin.emulateMedia({ reducedMotion: "reduce" });
  await admin.reload();
  await expect(admin.getByRole("heading", { level: 1 })).toBeVisible();
  await picture(admin, "control-room");
  await admin.goto("/");
  await expect(admin.getByText("Sales and refunds since the first day")).toBeVisible();
  await picture(admin, "overview", true);

  const visitor = await newBrowser(browser);
  refused.push(refusalsOf(visitor));
  await visitor.emulateMedia({ reducedMotion: "reduce" });
  await visitor.goto("/");
  await expect(visitor.getByRole("heading", { level: 1 })).toBeVisible();
  await picture(visitor, "home");
  await visitor.getByRole("heading", { name: "The world right now" }).scrollIntoViewIfNeeded();
  await visitor.mouse.wheel(0, 300);
  await visitor.waitForTimeout(4_000);
  await picture(visitor, "globe");
  await visitor.goto("/live");
  await expect(visitor.getByRole("heading", { name: "In the air now" })).toBeVisible();
  await visitor.waitForTimeout(3_000);
  await picture(visitor, "live");
  await visitor.goto("/simulation");
  await visitor.getByRole("button", { name: "Launch: Two travellers, one seat" }).click();
  await expect(visitor.getByText("Meltemi kept every promise")).toBeVisible({ timeout: 30_000 });
  await picture(visitor, "simulation");

  // The rules of security-headers.conf let all of this through
  expect(refused.flat()).toEqual([]);
});
