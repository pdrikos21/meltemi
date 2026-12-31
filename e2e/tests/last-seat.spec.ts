import { expect, test } from "@playwright/test";
import { cancel, day, hold, newBrowser, newPassenger, openPayment, openSeats, pay, seat } from "./people";
import { signInAdmin } from "./admin";

/** The final demonstration of Meltemi: two people, one seat, and an administrator who counts. */
test("two passengers want the same seat, and everybody sees the same truth", async ({ browser }) => {
  const maria = await newPassenger(browser, "Maria Papadaki");
  const nikos = await newPassenger(browser, "Nikos Pappas");
  const admin = await newBrowser(browser);
  await signInAdmin(admin);
  const sold = async () => {
    await admin.goto("/");
    const tile = admin.getByText("Seats sold", { exact: true }).locator("..");
    await expect(tile).toContainText(/\d/);
    return Number((await tile.innerText()).replace(/\D/g, ""));
  };
  await openSeats(maria.page, "SKG", day(7));
  await openSeats(nikos.page, "SKG", day(7));
  const before = await sold();

  // Maria holds the seat, and it changes on the screen of Nikos without a reload
  await hold(maria.page, "22F");
  await expect(seat(nikos.page, "22F")).toHaveAccessibleName(/held$/, { timeout: 5_000 });

  // Her first confirmation is saved, but the answer gets lost. The web app asks again with the same key
  let confirmations = 0;
  const codes: string[] = [];
  await maria.page.route("**/api/v1/bookings", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const answer = await route.fetch();
    codes.push(((await answer.json()) as { code: string }[])[0]?.code ?? "");
    confirmations++;
    return confirmations === 1 ? route.abort("connectionreset") : route.fulfill({ response: answer });
  });
  await openPayment(maria.page, maria.passport);
  const code = await pay(maria.page);
  expect(codes).toEqual([code, code]);
  await expect(seat(nikos.page, "22F")).toHaveAccessibleName(/sold$/);
  expect(await sold()).toBe(before + 1);

  // She changes her mind, and now the seat is for Nikos
  await cancel(maria.page, code);
  await expect(seat(nikos.page, "22F")).toHaveAccessibleName(/available$/);
  await hold(nikos.page, "22F");
  await openPayment(nikos.page, nikos.passport);
  const second = await pay(nikos.page);
  expect(second).not.toBe(code);
  expect(await sold()).toBe(before + 1);

  // The ticket of somebody else stays secret
  await maria.page.goto(`/bookings/${second}`);
  await expect(maria.page.getByRole("img", { name: /^QR code/ })).toHaveCount(0);
  await expect(maria.page.getByRole("alert")).toBeVisible();
});
