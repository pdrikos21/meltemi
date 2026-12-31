import { randomInt } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";

export const PASSWORD = "password-of-a-test-1";

/** Letters that no other run has used, so a test can run again on the same database. */
const suffix = () => randomInt(1_000_000, 9_999_999).toString();

/** Opens a browser of its own for somebody, with own cookies, as on another device. */
export async function newBrowser(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  // The flat cabin has a button for every seat. The 3D one shows the same seats, but only a person can judge it
  await context.addInitScript(() => localStorage.setItem("meltemi.cabin", "2D"));
  return context.newPage();
}

/** Somebody who has just created an account and sees the start page of a passenger. */
export async function newPassenger(browser: Browser, fullName: string): Promise<{ page: Page; passport: string }> {
  const page = await newBrowser(browser);
  const number = suffix();
  const passport = `AB${number}`;
  const username = `${fullName.split(" ")[0]?.toLowerCase()}${number}`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Email").fill(`${username}@example.com`);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Passport").fill(passport);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Where to next?" })).toBeVisible();
  return { page, passport };
}

/** A day of the airline, moved from today. Athens decides which day it is. */
export function day(offset: number): string {
  return new Date(Date.now() + offset * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Athens" });
}

/** Searches with the form of the start page and opens the seats of the first flight. */
export async function openSeats(page: Page, to: string, date: string) {
  await page.goto("/");
  await page.getByLabel("From").selectOption("ATH");
  await page.getByLabel("To", { exact: true }).selectOption(to);
  await page.getByLabel("Departure").fill(date);
  await page.getByRole("button", { name: "Search flights" }).click();
  await page.getByRole("link", { name: /^Choose a seat on/ }).first().click();
  await expect(page.getByRole("heading", { name: "Choose your seat" })).toBeVisible();
}

/** The button of a seat in the flat cabin. Its name also says who has it: available, selected, held or sold. */
export const seat = (page: Page, number: string) => page.locator(`[data-seat="${number}"]`);

/** A seat in the middle of the cabin that nobody has yet. Earlier tests may have bought some. */
export async function freeSeat(page: Page): Promise<string> {
  const free = page.locator("[data-seat]:not([aria-disabled]):not([aria-pressed=true])").nth(90);
  return (await free.getAttribute("data-seat")) ?? "";
}

export async function hold(page: Page, number: string) {
  await seat(page, number).click();
  await expect(seat(page, number)).toHaveAccessibleName(/selected$/);
}

export async function openPayment(page: Page, passport: string) {
  await page.getByRole("link", { name: "Continue to payment" }).click();
  await page.getByLabel("Passport").fill(passport);
}

/** Pays with the good test card for everything that this person holds, and returns the code of the ticket. */
export async function pay(page: Page): Promise<string> {
  await page.getByRole("button", { name: /Pays/ }).click();
  await page.getByRole("button", { name: /^Pay / }).click();
  await expect(page).toHaveURL(/\/bookings\/[A-Z0-9]{6}$/);
  await expect(page.getByText(/is yours\. Have a good flight!/)).toBeVisible();
  return page.url().slice(-6);
}

export async function cancel(page: Page, code: string) {
  await page.goto(`/bookings/${code}`);
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByText(`Your booking ${code} was cancelled.`)).toBeVisible();
}

/** Listens to what the browser refuses because of security-headers.conf. One wrong rule, and a part of a page is missing. */
export function refusalsOf(page: Page): string[] {
  const refusals: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) refusals.push(message.text().slice(0, 300));
  });
  return refusals;
}
