import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";

const maria = {
  email: "maria@example.com",
  username: "maria",
  fullName: "Maria Papadaki",
  role: "PASSENGER",
  mustChangePassword: false,
};
const newAdmin = {
  email: "admin@meltemi.example",
  username: null,
  fullName: "Meltemi Admin",
  role: "ADMIN",
  mustChangePassword: true,
};
const healthy = { api: "UP", database: "UP", replicaSet: "rs0", transactionsSupported: true, upcomingFlights: 84 };

type Answer = { status: number; body?: object };

/** Answers by method and path. A list gives one answer per call and then repeats the last one. */
let answers: Record<string, Answer | Answer[]>;
let requests: { route: string; headers: Record<string, string>; body: unknown }[];

beforeEach(() => {
  document.cookie = "XSRF-TOKEN=token-1; path=/";
  answers = { "GET /auth/me": { status: 401, body: { code: "NOT_SIGNED_IN", fields: [] } } };
  requests = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const route = `${init.method ?? "GET"} ${url.replace("/api/v1", "")}`;
    requests.push({
      route,
      headers: (init.headers ?? {}) as Record<string, string>,
      body: init.body ? JSON.parse(init.body as string) : undefined,
    });
    const planned = answers[route];
    const answer = Array.isArray(planned) ? (planned.length > 1 ? planned.shift() : planned[0]) : planned;
    if (!answer) throw new TypeError("connection refused");
    return new Response(answer.body ? JSON.stringify(answer.body) : null, { status: answer.status });
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

async function fillRegistration(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("Full name"), "Maria Papadaki");
  await user.type(screen.getByLabelText("Email"), "maria@example.com");
  await user.type(screen.getByLabelText("Username"), "Maria");
  await user.type(screen.getByLabelText("Passport"), "ab1234567");
  await user.type(screen.getByLabelText("Password"), "password1");
  await user.click(screen.getByRole("button", { name: "Create account" }));
}

test("a new passenger registers and is signed in", async () => {
  answers["POST /auth/register"] = { status: 201, body: maria };
  answers["POST /auth/login"] = { status: 200, body: maria };
  const user = open("/register");

  await fillRegistration(user);

  expect(await screen.findByRole("heading", { name: "Welcome, Maria Papadaki" })).toBeTruthy();
  const sent = requests.find((request) => request.route === "POST /auth/register");
  expect(sent?.body).toMatchObject({ username: "maria", passport: "AB1234567" });
  expect(sent?.headers["X-XSRF-TOKEN"]).toBe("token-1");
});

test("explains wrong fields without calling the API", async () => {
  const user = open("/register");

  await user.type(await screen.findByLabelText("Passport"), "123");
  await user.type(screen.getByLabelText("Password"), "password");
  await user.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByText("Use two Latin letters and seven digits, like AB1234567.")).toBeTruthy();
  expect(screen.getByText("Add at least one digit.")).toBeTruthy();
  expect(requests.some((request) => request.route.startsWith("POST"))).toBe(false);
});

test("shows an error of the API next to its field", async () => {
  answers["POST /auth/register"] = { status: 409, body: { code: "EMAIL_TAKEN", fields: ["email"] } };
  const user = open("/register");

  await fillRegistration(user);

  expect(await screen.findByText("An account with this email already exists.")).toBeTruthy();
  const email = screen.getByLabelText("Email");
  expect(email.getAttribute("aria-invalid")).toBe("true");
  await waitFor(() => expect(document.activeElement).toBe(email));
});

test("signs in after a wrong password, and signs out", async () => {
  answers["POST /auth/login"] = [
    { status: 401, body: { code: "INVALID_CREDENTIALS", fields: [] } },
    { status: 200, body: maria },
  ];
  answers["POST /auth/logout"] = { status: 204 };
  const user = open("/login");

  await user.type(await screen.findByLabelText("Email or username"), "maria");
  await user.type(screen.getByLabelText("Password"), "password1");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect((await screen.findByRole("alert")).textContent).toContain("is not correct");

  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await user.click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "One seat. One passenger." })).toBeTruthy();
});

test("a temporary password leads only to the screen that replaces it", async () => {
  answers["GET /auth/me"] = { status: 200, body: newAdmin };
  answers["POST /auth/change-password"] = { status: 200, body: { ...newAdmin, mustChangePassword: false } };
  const user = open("/");

  expect(await screen.findByRole("heading", { name: "Choose your own password" })).toBeTruthy();
  await user.type(screen.getByLabelText("Temporary password"), "temporary-1");
  await user.type(screen.getByLabelText("New password"), "my-own-password-2");
  await user.type(screen.getByLabelText("New password again"), "something-else-3");
  await user.click(screen.getByRole("button", { name: "Change password" }));
  expect(await screen.findByText("The two passwords are different.")).toBeTruthy();

  await user.clear(screen.getByLabelText("New password again"));
  await user.type(screen.getByLabelText("New password again"), "my-own-password-2");
  await user.click(screen.getByRole("button", { name: "Change password" }));
  expect((await screen.findByRole("status")).textContent).toContain("Your password was changed");
});

test("a visitor is sent to sign in first", async () => {
  open("/change-password");
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
});

test("offers a new attempt when the API does not answer", async () => {
  delete answers["GET /auth/me"];
  const user = open("/");
  expect(await screen.findByRole("heading", { name: "Meltemi did not answer" })).toBeTruthy();

  answers["GET /auth/me"] = { status: 200, body: maria };
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Welcome, Maria Papadaki" })).toBeTruthy();
});

test("the status page tells an unreachable database apart from an unreachable API", async () => {
  answers["GET /status"] = [
    { status: 503, body: { ...healthy, database: "DOWN", replicaSet: null, transactionsSupported: false } },
    { status: 200, body: healthy },
  ];
  const user = open("/status");
  expect(await screen.findByText("Not reachable")).toBeTruthy();
  expect(screen.getByText("Running")).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Check again" }));
  expect(await screen.findByText("Ready on replica set rs0")).toBeTruthy();
  expect(screen.getByText("84 scheduled")).toBeTruthy();
});

test("closing an account shows the code, even after the session is gone", async () => {
  answers["GET /auth/me"] = { status: 200, body: maria };
  answers["POST /accounts/me/deactivate"] = [
    { status: 400, body: { code: "WRONG_PASSWORD", fields: ["password"] } },
    { status: 200, body: { code: "abcd2345efgh" } },
  ];
  const user = open("/");
  await user.click(await screen.findByRole("link", { name: "Account" }));
  await user.click(await screen.findByRole("link", { name: "Deactivate account" }));

  await user.type(await screen.findByLabelText("Password"), "password1");
  await user.click(screen.getByRole("button", { name: "Deactivate account" }));
  expect(await screen.findByText("This is not your current password.")).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Deactivate account" }));
  expect(await screen.findByText("abcd2345efgh")).toBeTruthy();
  expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();

  await user.click(screen.getByRole("link", { name: "I saved it" }));
  expect(await screen.findByRole("heading", { name: "One seat. One passenger." })).toBeTruthy();
});

test("the code opens the account and leads to sign in", async () => {
  answers["POST /accounts/reactivate"] = [
    { status: 401, body: { code: "REACTIVATION_FAILED", fields: [] } },
    { status: 429, body: { code: "TOO_MANY_ATTEMPTS", fields: [] } },
    { status: 204 },
  ];
  const user = open("/login");
  await user.click(await screen.findByRole("link", { name: "Reactivate it" }));
  await user.type(await screen.findByLabelText("Passport"), "AB1234567");
  await user.type(screen.getByLabelText("Code"), "abcd2345efgh");

  const send = screen.getByRole("button", { name: "Reactivate account" });
  await user.click(send);
  expect((await screen.findByRole("alert")).textContent).toContain("is not correct");
  await user.click(send);
  expect(await screen.findByText(/Wait 15 minutes/)).toBeTruthy();
  await user.click(send);
  expect((await screen.findByRole("status")).textContent).toContain("Your account is open again");
});

test("an administrator cannot close the account", async () => {
  answers["GET /auth/me"] = { status: 200, body: { ...newAdmin, mustChangePassword: false } };
  open("/account/deactivate");
  expect(await screen.findByRole("heading", { name: "Your account" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Deactivate account" })).toBeNull();
});
