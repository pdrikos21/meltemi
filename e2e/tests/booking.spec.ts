import { expect, test } from "@playwright/test";
import { newFlight } from "./admin";
import { cancel, day, freeSeat, hold, newBrowser, newPassenger, openPayment, openSeats, pay, refusalsOf } from "./people";

test("a passenger books, gets a boarding pass and a notification, and cancels", async ({ browser }) => {
  const { page, passport } = await newPassenger(browser, "Maria Papadaki");
  const refusals = refusalsOf(page);
  await openSeats(page, "HER", day(6));
  await hold(page, "20C");
  await hold(page, "20D");
  await expect(page.getByRole("link", { name: "Continue to payment" })).toBeVisible();
  // One of the two seats is enough after all
  await page.getByRole("button", { name: "Release 20D" }).click();

  // The card has no money, so nothing is sold and the seat still waits
  await openPayment(page, passport);
  await page.getByRole("button", { name: /Has no money/ }).click();
  await page.getByRole("button", { name: /^Pay / }).click();
  await expect(page.getByText("This card does not have enough money. Use another one.")).toBeVisible();

  const code = await pay(page);
  await expect(page.getByRole("img", { name: /^QR code/ })).toBeVisible();
  await expect(page.getByText(code)).toBeVisible();

  // The browser draws the boarding pass as a PDF by itself, which the rules of security-headers.conf must allow
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  expect(refusals).toEqual([]);

  // The news travels through the outbox and RabbitMQ
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(page.getByRole("link", { name: /Your ticket to Heraklion is ready/ })).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("Escape");

  await cancel(page, code);
  await page.goto("/bookings");
  await expect(page.getByText("Cancelled").first()).toBeVisible();
});

test("a passenger checks in for a flight that leaves within a day", async ({ browser }, testInfo) => {
  const flight = await newFlight(await newBrowser(browser), testInfo.project.name === "phone" ? "IST" : "SOF");
  const { page, passport } = await newPassenger(browser, "Eleni Makri");
  await page.goto(`/flights/${flight}/seats`);
  const number = await freeSeat(page);
  await hold(page, number);
  await openPayment(page, passport);
  await pay(page);
  await page.getByRole("button", { name: `Check in for seat ${number}` }).click();
  await expect(page.getByText(`Checked in: ${number}. Show the QR code at the gate.`)).toBeVisible();
});
