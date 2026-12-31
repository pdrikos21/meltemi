import { expect, test } from "@playwright/test";
import { newPassenger } from "./people";

test("what is not for everybody is closed", async ({ request }) => {
  // Nginx forwards only /api, so this address gives the web app and no measurements
  expect(await (await request.get("/actuator/prometheus")).text()).not.toContain("meltemi_");
  expect((await request.get("/api/v1/bookings")).status()).toBe(401);
  expect((await request.get("/api/v1/admin/reports")).status()).toBe(401);
  // Without the token of our own page, a form on another site cannot even try a password
  const answer = await request.post("/api/v1/auth/login", { data: { login: "nobody", password: "password-1" } });
  expect(answer.status()).toBe(403);
});

test("a script in the page cannot read the session", async ({ browser }) => {
  const { page } = await newPassenger(browser, "Katerina Vlachou");
  const cookies = await page.context().cookies();
  expect(cookies.find(({ name }) => name === "MELTEMI_SESSION")).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("MELTEMI_SESSION");
});
