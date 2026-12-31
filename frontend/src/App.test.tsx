import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "./account";
import App from "./App";
import { addDays, localDay } from "./format";
import { preferredLanguage, speak } from "./language";
import { closeAllToasts } from "./toasts";

// Drawing needs WebGL, which exists only in real browsers. The list beside the map works without it
vi.mock("./pages/map/WorldMap", () => ({ WorldMap: () => null }));
vi.mock("./pages/live/LiveMap", () => ({ LiveMap: () => null }));

// Loads the screens that normally arrive with their first visit, so no test has to wait for them
beforeAll(async () => {
  await Promise.all([
    import("./pages/map/MapPage"),
    import("./pages/seats/SeatsPage"),
    import("./pages/bookings/CheckoutPage"),
    import("./pages/bookings/TicketPage"),
    import("./pages/bookings/TripPage"),
    import("./pages/admin/Dashboard"),
    import("./pages/admin/Timetable"),
    import("./pages/admin/NewFlight"),
    import("./pages/admin/NewAdmin"),
  ]);
}, 60_000);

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
const admin = { ...newAdmin, mustChangePassword: false };
const healthy = {
  api: "UP",
  instance: "a1b2c3",
  database: "UP",
  cache: "UP",
  messages: "UP",
  replicaSet: "rs0",
  transactionsSupported: true,
  upcomingFlights: 84,
};

type Answer = { status: number; body?: object };

/** Answers by method and path. A list gives one answer per call and then repeats the last one. */
let answers: Record<string, Answer | Answer[]>;
let requests: { route: string; headers: Record<string, string>; body: unknown }[];

/** A connection that opens, speaks and breaks only when a test says so. */
class TestSocket {
  static all: TestSocket[] = [];
  onopen?: () => void;
  onmessage?: () => void;
  onclose?: () => void;
  close = vi.fn();
  constructor(readonly address: URL) {
    TestSocket.all.push(this);
  }
}

beforeEach(() => {
  TestSocket.all = [];
  vi.stubGlobal("WebSocket", TestSocket);
  document.cookie = "XSRF-TOKEN=token-1; path=/";
  vi.stubGlobal("scrollTo", vi.fn());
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

afterEach(async () => {
  cleanup();
  closeAllToasts();
  localStorage.clear();
  await speak("en");
  vi.unstubAllGlobals();
});

function open(path: string) {
  const queryClient = createQueryClient(0);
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

  expect(await screen.findByRole("heading", { name: "Where to next?" })).toBeTruthy();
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
  // The menu closes on every navigation, so wait for the start page first
  await screen.findByRole("heading", { name: "Where to next?" });
  await user.click(screen.getByRole("button", { name: "Menu of Maria Papadaki" }));
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "One seat. One passenger." })).toBeTruthy();
});

test("a temporary password leads only to the screen that replaces it", async () => {
  answers["GET /auth/me"] = { status: 200, body: newAdmin };
  answers["POST /auth/change-password"] = { status: 200, body: admin };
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
  // The message survives the change of screen, and can be closed
  expect(await screen.findByText(/^Your password was changed/)).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Close message" }));
  expect(screen.queryByText(/^Your password was changed/)).toBeNull();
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
  expect(await screen.findByRole("heading", { name: "Where to next?" })).toBeTruthy();
});

test("the status page tells an unreachable database apart from an unreachable API", async () => {
  answers["GET /status"] = [
    { status: 503, body: { ...healthy, database: "DOWN", replicaSet: null, transactionsSupported: false } },
    { status: 200, body: healthy },
  ];
  const user = open("/status");
  expect(await screen.findByText("Not reachable")).toBeTruthy();
  expect(screen.getByText(/^Running/)).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Check again" }));
  expect(await screen.findByText("Ready on replica set rs0")).toBeTruthy();
  expect(screen.getByText("84 scheduled")).toBeTruthy();
  expect(screen.getByText("Running, instance a1b2c3")).toBeTruthy();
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

test("the account hides the email until somebody asks for it", async () => {
  answers["GET /auth/me"] = { status: 200, body: maria };
  answers["POST /auth/logout"] = { status: 204 };
  const user = open("/account");

  expect(await screen.findByText("m\u2022\u2022\u2022\u2022@example.com")).toBeTruthy();
  expect(screen.queryByText("maria@example.com")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Show email" }));
  expect(screen.getByText("maria@example.com")).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByText("You are signed out.")).toBeTruthy();
  expect(await screen.findByRole("heading", { name: "One seat. One passenger." })).toBeTruthy();
});

test("the language changes at once and keeps what somebody has typed", async () => {
  const user = open("/login");
  await user.type(await screen.findByLabelText("Email or username"), "maria");
  await user.click(within(screen.getByRole("main")).getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Enter your password.")).toBeTruthy();

  await user.click(screen.getByRole("button", { name: /ελληνικά/ }));
  expect(await screen.findByRole("heading", { name: "Σύνδεση" })).toBeTruthy();
  expect((screen.getByLabelText("Email ή όνομα χρήστη") as HTMLInputElement).value).toBe("maria");
  // Also a message that was already there
  expect(screen.getByText("Γράψτε τον κωδικό πρόσβασης.")).toBeTruthy();
  expect(document.title).toBe("Σύνδεση | Meltemi");
  expect(document.documentElement.lang).toBe("el");
  expect(preferredLanguage()).toBe("el");

  await user.click(screen.getByRole("button", { name: /English/ }));
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
});

test("a password can be shown while typing", async () => {
  const user = open("/login");
  const password = (await screen.findByLabelText("Password")) as HTMLInputElement;

  await user.type(password, "password1");
  expect(password.type).toBe("password");
  await user.click(screen.getByRole("button", { name: "Show password" }));
  expect(password.type).toBe("text");
  expect(password.value).toBe("password1");
});

test("an administrator cannot close the account", async () => {
  answers["GET /auth/me"] = { status: 200, body: admin };
  open("/account/deactivate");
  expect(await screen.findByRole("heading", { name: "Your account" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Deactivate account" })).toBeNull();
});

const flight = {
  code: "AT27081310",
  origin: "ATH",
  destination: "SKG",
  departure: "2027-08-13T10:00:00",
  arrival: "2027-08-13T10:55:00",
  durationMinutes: 55,
  priceCents: 6900,
  lowestPriceCents: 6900,
  availableSeats: 220,
  heldSeats: 0,
  bookedSeats: 0,
  soldCents: 0,
};
const sold = {
  ...flight,
  code: "AL27081408",
  destination: "LHR",
  departure: "2027-08-14T08:00:00",
  availableSeats: 217,
  heldSeats: 1,
  soldCents: 15600,
  bookedSeats: 2,
};

const airports = {
  status: 200,
  body: [
    { code: "ATH", city: "Athens", area: "GREECE", latitude: 37.9364, longitude: 23.9445, timeZone: "Europe/Athens" },
    { code: "SKG", city: "Thessaloniki", area: "GREECE", latitude: 40.5197, longitude: 22.9709, timeZone: "Europe/Athens" },
    { code: "LHR", city: "London", area: "EUROPE", latitude: 51.47, longitude: -0.4543, timeZone: "Europe/London" },
  ],
};

function signInAdmin() {
  answers["GET /auth/me"] = { status: 200, body: admin };
  answers["GET /airports"] = airports;
}

test("an administrator changes a price, and sees which flights are fixed", async () => {
  signInAdmin();
  answers["GET /admin/flights"] = [
    { status: 200, body: [flight, sold] },
    { status: 200, body: [{ ...flight, priceCents: 7950 }, sold] },
  ];
  answers["PATCH /admin/flights/AT27081310/price"] = { status: 200, body: flight };
  const user = open("/admin/flights");

  // The timetable opens on its first day
  expect(await screen.findByRole("heading", { name: /Friday.* 13 August 2027/ })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Athens to London" })).toBeNull();
  await user.selectOptions(screen.getByLabelText("Day"), "2027-08-14");
  expect(await screen.findByRole("heading", { name: "Athens to London" })).toBeTruthy();
  expect(screen.getByText(/217 free, 1 held, 2 booked/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Archive AL27081408" })).toBeNull();
  await user.selectOptions(screen.getByLabelText("Route"), await screen.findByText("Athens to Thessaloniki"));

  await user.click(screen.getByRole("button", { name: "Change price of AT27081310" }));
  const price = screen.getByLabelText("New price in euros");
  await user.clear(price);
  await user.type(price, "free");
  await user.click(screen.getByRole("button", { name: "Save price" }));
  expect(await screen.findByText(/Enter a price like/)).toBeTruthy();

  await user.clear(price);
  await user.type(price, "79,5");
  await user.click(screen.getByRole("button", { name: "Save price" }));
  expect(await screen.findByText(/79\.50/)).toBeTruthy();
  expect(requests.find((request) => request.route.startsWith("PATCH"))?.body).toEqual({ priceCents: 7950 });
});

test("an administrator finds a flight of any day by its city", async () => {
  signInAdmin();
  answers["GET /admin/flights"] = { status: 200, body: [flight, sold] };
  const user = open("/admin/flights");

  const search = await screen.findByRole("searchbox", { name: "City, airport or flight" });
  await user.type(search, "lhr");
  expect(await screen.findByRole("heading", { name: "Athens to London" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Athens to Thessaloniki" })).toBeNull();
  expect(screen.getByText("1 of 2 flights")).toBeTruthy();
  await user.type(search, " tokyo");
  expect(screen.getByText("No flight of the timetable matches.")).toBeTruthy();
});

test("an administrator starts with the numbers of the coming flights", async () => {
  signInAdmin();
  answers["GET /admin/flights"] = { status: 200, body: [flight, sold] };
  answers["GET /admin/reports"] = {
    status: 200,
    body: {
      sold: { count: 5, cents: 45_000 },
      refunded: { count: 2, cents: 14_700 },
      upcoming: { flights: 2, seats: 440, booked: 11, held: 1 },
    },
  };
  open("/");

  expect(await screen.findByRole("heading", { name: "Welcome, Meltemi" })).toBeTruthy();
  // Two seats of 69 euros, and one of them has more legroom
  expect(await screen.findByText("\u20ac156.00")).toBeTruthy();
  expect(await screen.findByText("Athens to London")).toBeTruthy();
  expect(screen.getByText("2 sold, 217 free")).toBeTruthy();
  // Five tickets were sold, and two of them came back
  expect(await screen.findByText("\u20ac303.00")).toBeTruthy();
  expect(screen.getByText("Tickets: 3")).toBeTruthy();
  expect(screen.getByText("2.5%")).toBeTruthy();
});

test("explains why a flight could not be archived", async () => {
  signInAdmin();
  answers["GET /admin/flights"] = { status: 200, body: [flight] };
  answers["DELETE /admin/flights/AT27081310"] = { status: 409, body: { code: "SEATS_TAKEN", fields: [] } };
  const user = open("/admin/flights");

  await user.click(await screen.findByRole("button", { name: "Archive AT27081310" }));
  await user.click(screen.getByRole("button", { name: "Archive AT27081310" }));
  expect((await screen.findByRole("alert")).textContent).toContain("A passenger just took a seat");
});

test("an administrator creates a flight", async () => {
  signInAdmin();
  answers["GET /admin/flights"] = { status: 200, body: [flight] };
  answers["POST /admin/flights"] = [
    { status: 409, body: { code: "FLIGHT_CODE_TAKEN", fields: ["departure"] } },
    { status: 201, body: flight },
  ];
  const user = open("/admin/flights/new");

  await screen.findAllByRole("option", { name: "Athens (ATH)" });
  await user.selectOptions(screen.getByLabelText("From"), "ATH");
  await user.selectOptions(screen.getByLabelText("To"), "ATH");
  await user.type(screen.getByLabelText("Departure"), "2027-08-13T10:00");
  await user.type(screen.getByLabelText("Duration in minutes"), "55");
  await user.type(screen.getByLabelText("Price in euros"), "69");
  await user.click(screen.getByRole("button", { name: "Create flight" }));
  expect(await screen.findByText("Choose a different airport from the origin.")).toBeTruthy();

  await user.selectOptions(screen.getByLabelText("To"), "SKG");
  await user.click(screen.getByRole("button", { name: "Create flight" }));
  expect(await screen.findByText(/already has the code of this hour/)).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Create flight" }));
  expect(await screen.findByText("Flight AT27081310 is in the timetable.")).toBeTruthy();
  expect(requests.find((request) => request.route === "POST /admin/flights")?.body).toEqual({
    origin: "ATH",
    destination: "SKG",
    departure: "2027-08-13T10:00",
    durationMinutes: 55,
    priceCents: 6900,
  });
});

test("a new administrator gets a password that appears once", async () => {
  signInAdmin();
  answers["POST /admin/users"] = { status: 201, body: { email: "b@example.com", temporaryPassword: "abcd2345efgh" } };
  const user = open("/");

  await user.click((await screen.findAllByRole("link", { name: "Add administrator" }))[0]!);
  await user.type(await screen.findByLabelText("Full name"), "Second Admin");
  await user.type(screen.getByLabelText("Email"), "b@example.com");
  await user.click(screen.getByRole("button", { name: "Add administrator" }));
  expect(await screen.findByText("abcd2345efgh")).toBeTruthy();
});

test("a passenger cannot open the pages of administrators", async () => {
  answers["GET /auth/me"] = { status: 200, body: maria };
  open("/admin/flights");
  expect(await screen.findByRole("heading", { name: "Where to next?" })).toBeTruthy();
});

test("an ended session leads to sign in", async () => {
  signInAdmin();
  answers["GET /admin/flights"] = { status: 401, body: { code: "NOT_SIGNED_IN", fields: [] } };
  open("/admin/flights");
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
});

/** The best price of some days in a row, where null is a day without free seats. */
function days(start: string, ...prices: (number | null)[]) {
  return {
    status: 200,
    body: prices.map((lowestPriceCents, index) => ({ date: addDays(start, index), lowestPriceCents })),
  };
}

test("a passenger searches and moves to the next day", async () => {
  const { heldSeats: _held, bookedSeats: _booked, ...result } = flight;
  answers["GET /auth/me"] = { status: 200, body: maria };
  answers["GET /airports"] = airports;
  answers["GET /flights?from=ATH&to=SKG&date=2099-08-13"] = { status: 200, body: [] };
  answers["GET /flights?from=ATH&to=SKG&date=2099-08-14"] = {
    status: 200,
    body: [result, { ...result, code: "AT27081315", availableSeats: 1 }],
  };
  answers["GET /flights/days?from=ATH&to=SKG&start=2099-08-11&days=5"] = days("2099-08-11", null, 8_950, null, 6_900, 7_900);
  answers["GET /flights/days?from=ATH&to=SKG&start=2099-08-12&days=5"] = { status: 500 };
  const user = open("/");

  await screen.findAllByRole("option", { name: "Athens (ATH)" });
  await user.click(screen.getByRole("button", { name: "Search flights" }));
  expect(await screen.findAllByText("Choose an airport.")).toHaveLength(1);

  await user.selectOptions(screen.getByLabelText("From"), "ATH");
  await user.selectOptions(screen.getByLabelText("To"), "SKG");
  await user.clear(screen.getByLabelText("Departure"));
  await user.type(screen.getByLabelText("Departure"), "2099-08-13");
  await user.click(screen.getByRole("button", { name: "Search flights" }));
  expect(await screen.findByText(/No flights with free seats/)).toBeTruthy();

  expect(await screen.findByRole("link", { name: "Wed 12 Aug \u20ac89.50" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Fri 14 Aug \u20ac69" })).toBeTruthy();
  expect(screen.getByRole("link", { current: "date" }).textContent).toContain("no flights");

  // The next day still works when its prices do not arrive
  await user.click(screen.getByRole("link", { name: "Next day" }));
  expect(await screen.findByText("AT27081310")).toBeTruthy();
  expect(screen.getByText("220 seats free")).toBeTruthy();
  expect(screen.getByText("Last seat")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Edit search" }));
  expect((await screen.findByLabelText<HTMLInputElement>("Departure")).value).toBe("2099-08-14");
});

test("a search from a link works, and can be tried again", async () => {
  answers["GET /auth/me"] = { status: 200, body: maria };
  answers["GET /airports"] = airports;
  answers["GET /flights?from=ATH&to=LHR&date=2099-08-13"] = [
    { status: 500 },
    { status: 200, body: [{ ...sold, availableSeats: 217 }] },
  ];
  const user = open("/?from=ATH&to=LHR&date=2099-08-13");

  expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("217 seats free")).toBeTruthy();
});

/** The rows behind the exits cost 18 euros more. */
const legroom = (seat: string) => (/^(14|26)[A-F]$/.test(seat) ? { extraCents: 1800 } : {});
const priceOf = (seat: string) => flight.priceCents + (legroom(seat).extraCents ?? 0);

/** The cabin of the API: 36 rows of six seats and a last row without C and D. */
function cabin(mine: Record<string, number>, others: Record<string, string> = {}) {
  const { heldSeats: _held, bookedSeats: _booked, ...result } = flight;
  const now = Date.now();
  const numbers = Array.from({ length: 37 }, (_, row) =>
    [...(row === 36 ? "ABEF" : "ABCDEF")].map((letter) => `${row + 1}${letter}`),
  ).flat();
  return {
    status: 200,
    body: {
      flight: result,
      now: new Date(now).toISOString(),
      seats: numbers.map((number) => ({
        number,
        status: number in mine ? "MINE" : (others[number] ?? "FREE"),
        ...legroom(number),
      })),
      myHolds: Object.entries(mine).map(([seat, timeLeft]) => ({
        holdId: `h_${seat}`,
        seat,
        expiresAt: new Date(now + timeLeft).toISOString(),
        priceCents: priceOf(seat),
      })),
    },
  };
}

function signInPassenger() {
  answers["GET /auth/me"] = { status: 200, body: maria };
  answers["GET /airports"] = airports;
}

/** All the holds of the passenger, with the milliseconds that each one has left. */
function heldSeats(...flights: [typeof flight, Record<string, number>][]) {
  const now = Date.now();
  const holdsOf = (mine: Record<string, number>) =>
    Object.entries(mine).map(([seat, left]) => ({
      holdId: `h_${seat}`,
      seat,
      expiresAt: new Date(now + left).toISOString(),
      priceCents: priceOf(seat),
    }));
  return {
    status: 200,
    body: {
      now: new Date(now).toISOString(),
      flights: flights.map(([result, mine]) => ({ flight: result, holds: holdsOf(mine) })),
    },
  };
}

const holdRequests = () => requests.filter((request) => request.route === "POST /flights/AT27081310/holds");

test("a passenger holds a seat and releases it", async () => {
  signInPassenger();
  answers["GET /flights?from=ATH&to=SKG&date=2099-08-13"] = { status: 200, body: [flight] };
  answers["GET /flights/AT27081310/seats"] = [cabin({}), cabin({ "12A": 600_000 }), cabin({})];
  answers["POST /flights/AT27081310/holds"] = { status: 201, body: {} };
  answers["DELETE /holds/h_12A"] = { status: 204 };
  const user = open("/?from=ATH&to=SKG&date=2099-08-13");

  await user.click(await screen.findByRole("link", { name: "Choose a seat on AT27081310" }));
  expect(await screen.findByRole("heading", { name: "Choose your seat" })).toBeTruthy();
  await user.click(await screen.findByRole("button", { name: "12A, window, available" }));

  expect(await screen.findByRole("button", { name: "12A, window, selected" })).toBeTruthy();
  expect(screen.getByText(/^(10:00|9:59)$/)).toBeTruthy();
  expect(holdRequests()[0]?.body).toEqual({ seat: "12A" });

  await user.click(screen.getByRole("button", { name: "Release 12A" }));
  expect(await screen.findByRole("button", { name: "12A, window, available" })).toBeTruthy();
  expect(screen.getByText(/stays yours for 10 minutes/)).toBeTruthy();
});

test("a lost answer is asked again with the same key", async () => {
  signInPassenger();
  answers["GET /flights/AT27081310/seats"] = [cabin({}), cabin({}, { "1C": "HELD" })];
  answers["POST /flights/AT27081310/holds"] = [
    { status: 503 },
    { status: 409, body: { code: "SEAT_UNAVAILABLE", fields: ["seat"] } },
  ];
  const user = open("/flights/AT27081310/seats");

  await user.click(await screen.findByRole("button", { name: "1C, aisle, available" }));

  const alert = await screen.findByRole("alert", undefined, { timeout: 3000 });
  expect(alert.textContent).toContain("1C: Another passenger just took this seat");
  expect(await screen.findByRole("button", { name: "1C, aisle, held" })).toBeTruthy();
  const keys = holdRequests().map((request) => request.headers["Idempotency-Key"]);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toMatch(/^[\w-]{36}$/);
  expect(keys[1]).toBe(keys[0]);
});

test("the arrow keys walk through the cabin", async () => {
  signInPassenger();
  answers["GET /flights/AT27081310/seats"] = cabin({}, { "1A": "BOOKED", "1D": "HELD" });
  const user = open("/flights/AT27081310/seats");
  const first = await screen.findByRole("button", { name: "1B, middle, available" });
  const focused = () => document.activeElement?.getAttribute("data-seat");

  first.focus();
  await user.keyboard("{ArrowRight}{ArrowRight}");
  expect(focused()).toBe("1D");
  // A held seat can be read but not taken
  await user.keyboard("{Enter}");
  expect(holdRequests()).toHaveLength(0);

  await user.keyboard("{ArrowUp}{End}");
  expect(focused()).toBe("1F");
  screen.getByRole("button", { name: "36C, aisle, available" }).focus();
  await user.keyboard("{ArrowDown}");
  expect(focused()).toBe("37B");
  await user.keyboard("{ArrowRight}{ArrowDown}");
  expect(focused()).toBe("37E");
  // Tab stops once inside the cabin
  expect(document.querySelectorAll("[data-seat][tabindex='0']")).toHaveLength(1);
});

test("a seat with more legroom says what it costs, and the total knows it", async () => {
  signInPassenger();
  answers["GET /flights/AT27081310/seats"] = cabin({ "14A": 500_000, "12A": 500_000 });
  open("/flights/AT27081310/seats");
  const seat = await screen.findByRole("button", { name: "14B, middle, more legroom, available" });
  expect(seat.getAttribute("data-tip")).toBe("14B, middle, more legroom, \u20ac87");
  expect(screen.getByRole("button", { name: "13B, middle, available" }).getAttribute("data-tip")).toContain("\u20ac69");
  // One sign for each of the two rows
  expect(screen.getAllByText("More legroom, +\u20ac18")).toHaveLength(2);
  expect(screen.getAllByText("\u20ac156.00").length).toBeGreaterThan(0);
});

test("the seats change by themselves while the connection is open", async () => {
  signInPassenger();
  answers["GET /flights/AT27081310/seats"] = cabin({});
  open("/flights/AT27081310/seats");
  expect(await screen.findByText("Seats refresh every few seconds")).toBeTruthy();
  await waitFor(() => expect(TestSocket.all).toHaveLength(1));
  const socket = TestSocket.all[0]!;
  expect(socket.address.href).toBe("ws://localhost:3000/api/v1/flights/AT27081310/live");

  await act(async () => socket.onopen?.());
  expect(await screen.findByText(/^Live:/)).toBeTruthy();
  answers["GET /flights/AT27081310/seats"] = cabin({}, { "7A": "HELD" });
  await act(async () => socket.onmessage?.());
  // Sooner than any timer would ask
  expect(await screen.findByRole("button", { name: "7A, window, held" })).toBeTruthy();

  // The connection breaks, and a new one opens by itself
  await act(async () => socket.onclose?.());
  expect(screen.getByText("Seats refresh every few seconds")).toBeTruthy();
  await waitFor(() => expect(TestSocket.all).toHaveLength(2), { timeout: 2000 });

  cleanup();
  expect(TestSocket.all[1]!.close).toHaveBeenCalled();
});

test("tells when the time of a seat has ended", async () => {
  signInPassenger();
  answers["GET /flights/AT27081310/seats"] = cabin({ "5E": 300 });
  open("/flights/AT27081310/seats");
  expect(await screen.findByText("Less than a minute left for 5E.")).toBeTruthy();

  const later = cabin({});
  later.body.now = new Date(Date.now() + 1000).toISOString();
  answers["GET /flights/AT27081310/seats"] = later;
  expect((await screen.findByRole("alert", undefined, { timeout: 3000 })).textContent).toContain(
    "The 10 minutes for 5E have ended.",
  );
});

const ticket = {
  code: "K7MQ2X",
  tripCode: "K7MQ2X",
  tripSize: 1,
  boardingToken: "q3VbT0mZ8kXo1Yc5nR7sWg",
  status: "CONFIRMED",
  flightCode: "AT27081310",
  origin: "ATH",
  destination: "SKG",
  departure: "2099-08-13T10:00:00",
  arrival: "2099-08-13T10:55:00",
  durationMinutes: 55,
  seat: "12A",
  passenger: "Maria Papadaki",
  passportEnding: "567",
  priceCents: 6900,
  cardLast4: "4242",
  bookedAt: "2099-08-01T08:00:00Z",
  cancelledAt: null,
  checkedIn: false,
  boarded: false,
  canCheckIn: false,
  canCancel: true,
};
const cancelled = { ...ticket, status: "CANCELLED", cancelledAt: "2099-08-02T08:00:00Z", canCancel: false };

async function fillPayment(user: ReturnType<typeof userEvent.setup>, card: RegExp) {
  await user.type(await screen.findByLabelText("Passport"), "ab1234567");
  await user.click(screen.getByRole("button", { name: card }));
  await user.click(screen.getByRole("button", { name: /^Pay .69\.00$/ }));
}

const sentTo = (route: string) => requests.filter((request) => request.route === route);

test("signing in continues where the visitor was going", async () => {
  answers["POST /auth/login"] = { status: 200, body: maria };
  answers["GET /airports"] = airports;
  answers["GET /flights/AT27081310/seats"] = cabin({});
  const user = open("/flights/AT27081310/seats");

  await user.type(await screen.findByLabelText("Email or username"), "maria");
  await user.type(screen.getByLabelText("Password"), "password1");
  await user.click(screen.getByRole("button", { name: "Sign in" }));

  expect(await screen.findByRole("heading", { name: "Choose your seat" })).toBeTruthy();
});

test("a postcard starts a search, and the airports can be swapped", async () => {
  signInPassenger();
  const user = open("/");

  await user.click(await screen.findByRole("link", { name: "Thessaloniki" }));
  expect(await screen.findByRole("heading", { name: "Athens to Thessaloniki" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Edit search" }));
  const from = (await screen.findByLabelText("From")) as HTMLSelectElement;
  const to = screen.getByLabelText("To") as HTMLSelectElement;
  await waitFor(() => expect([from.value, to.value]).toEqual(["ATH", "SKG"]));
  expect(requests.some((request) => request.route.startsWith("GET /flights?from=ATH&to=SKG&date="))).toBe(true);

  await user.click(screen.getByRole("button", { name: "Swap the airports" }));
  expect([from.value, to.value]).toEqual(["SKG", "ATH"]);
});

test("the map leads to the cheapest day of a city", async () => {
  signInPassenger();
  answers["GET /destinations?from=ATH"] = {
    status: 200,
    body: [
      { airport: "SKG", lowestPriceCents: 6_900, date: "2099-08-14", durationMinutes: 55 },
      { airport: "LHR", lowestPriceCents: 14_950, date: "2099-08-13", durationMinutes: 240 },
    ],
  };
  answers["GET /destinations?from=SKG"] = { status: 200, body: [] };
  const user = open("/");

  await user.click(await screen.findByRole("link", { name: "Map" }));
  await user.click(await screen.findByRole("button", { name: "Thessaloniki from \u20ac69" }));
  expect(screen.getByRole("heading", { name: "Thessaloniki" })).toBeTruthy();
  expect(screen.getByText("Friday, 14 August 2099")).toBeTruthy();
  expect(screen.getByText("299 km from Athens")).toBeTruthy();
  expect(screen.getByRole("link", { name: "See flights to Thessaloniki" }).getAttribute("href")).toBe(
    "/?from=ATH&to=SKG&date=2099-08-14",
  );

  await user.selectOptions(screen.getByLabelText("From"), "SKG");
  expect(await screen.findByText("There are no flights from Thessaloniki in the coming weeks.")).toBeTruthy();
});

const wayBack = {
  ...flight,
  code: "TA27081718",
  origin: "SKG",
  destination: "ATH",
  departure: "2099-08-17T18:00:00",
  arrival: "2099-08-17T18:55:00",
};

test("a passenger pays and gets a ticket", async () => {
  signInPassenger();
  answers["GET /flights/AT27081310/seats"] = cabin({ "12A": 500_000 });
  answers["GET /holds"] = heldSeats([flight, { "12A": 500_000 }]);
  answers["POST /payments"] = { status: 201, body: { paymentId: "test_1" } };
  // The first answer gets lost on the way
  answers["POST /bookings"] = [{ status: 503 }, { status: 201, body: [ticket] }];
  answers["GET /bookings/K7MQ2X"] = { status: 200, body: ticket };
  const user = open("/flights/AT27081310/seats");

  await user.click(await screen.findByRole("link", { name: "Continue to payment" }));
  await fillPayment(user, /Pays/);

  expect(await screen.findByText("K7MQ2X", undefined, { timeout: 3000 })).toBeTruthy();
  expect(screen.getByText("Seat 12A is yours. Have a good flight!")).toBeTruthy();
  expect(screen.getByRole("img", { name: /^QR code/ })).toBeTruthy();
  // Paid once and confirmed twice with the same key, and the booking never sees the card
  expect(sentTo("POST /payments").map((request) => request.body)).toEqual([
    { holdIds: ["h_12A"], cardNumber: "4242424242424242" },
  ]);
  const confirmations = sentTo("POST /bookings");
  expect(confirmations).toHaveLength(2);
  expect(confirmations[1]?.headers["Idempotency-Key"]).toBe(confirmations[0]?.headers["Idempotency-Key"]);
  expect(confirmations[1]?.body).toEqual({
    paymentId: "test_1",
    tickets: [{ holdId: "h_12A", passenger: { fullName: "Maria Papadaki", passport: "AB1234567" } }],
  });
});

test("a chosen return day leads from the seat to the flight back", async () => {
  signInPassenger();
  answers["GET /flights?from=ATH&to=SKG&date=2099-08-13"] = { status: 200, body: [flight] };
  answers["GET /flights?from=SKG&to=ATH&date=2099-08-17"] = { status: 200, body: [wayBack] };
  answers["GET /flights/AT27081310/seats"] = cabin({ "12A": 500_000 });
  answers["GET /holds"] = heldSeats([flight, { "12A": 500_000 }]);
  const user = open("/?from=ATH&to=SKG&date=2099-08-13&back=2099-08-17");

  expect(await screen.findByText("Return: Monday, 17 August 2099")).toBeTruthy();
  await user.click(await screen.findByRole("link", { name: "Choose a seat on AT27081310" }));
  await user.click(await screen.findByRole("link", { name: "Choose the return" }));

  expect(await screen.findByRole("heading", { name: "Thessaloniki to Athens" })).toBeTruthy();
  expect(await screen.findByText("Your return flight")).toBeTruthy();
  expect(await screen.findByRole("link", { name: "Choose a seat on TA27081718" })).toBeTruthy();
  // The seat of the first flight is not forgotten
  expect(screen.getByRole("link", { name: /1 seat waits for you$/ }).getAttribute("href")).toBe("/checkout");
});

test("nobody can return before leaving", async () => {
  signInPassenger();
  open("/?from=ATH&to=SKG&date=2099-08-13&back=2099-08-12");

  expect(await screen.findByRole("heading", { name: "Where to next?" })).toBeTruthy();
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Search flights" }));
  expect(await screen.findByText("Choose the day of the first flight, or a later one.")).toBeTruthy();
});

test("two passengers and a return flight are paid together", async () => {
  signInPassenger();
  answers["GET /holds"] = heldSeats([flight, { "12A": 500_000, "12B": 400_000 }], [wayBack, { "3C": 600_000 }]);
  answers["POST /payments"] = { status: 201, body: { paymentId: "test_1" } };
  const other = { ...ticket, code: "B8PWN4", tripSize: 3, seat: "12B", passenger: "Nikos Pappas" };
  const home = { ...ticket, code: "C5TRZ9", tripSize: 3, seat: "3C", origin: "SKG", destination: "ATH" };
  const trip = [{ ...ticket, tripSize: 3 }, other, home];
  answers["POST /bookings"] = { status: 201, body: trip };
  answers["GET /bookings/trips/K7MQ2X"] = { status: 200, body: trip };
  const user = open("/checkout");

  const second = within(await screen.findByRole("group", { name: "Passenger 2" }));
  const first = within(screen.getByRole("group", { name: "Passenger 1" }));
  await user.type(first.getByLabelText("Passport"), "ab1234567");
  await user.type(second.getByLabelText("Full name"), "Nikos Pappas");
  await user.type(second.getByLabelText("Passport"), "cd7654321");
  // Nikos flies home, and Maria stays
  await user.selectOptions(second.getByLabelText("Thessaloniki to Athens"), "Seat 3C");
  expect((first.getByLabelText("Thessaloniki to Athens") as HTMLSelectElement).selectedOptions[0]?.text).toBe(
    "Not on this flight",
  );
  await user.click(screen.getByRole("button", { name: /Pays/ }));
  await user.click(screen.getByRole("button", { name: /^Pay .207\.00$/ }));

  expect(await screen.findByText("Your 3 tickets are ready. Have a good flight!")).toBeTruthy();
  expect(screen.getAllByRole("article", { name: "Boarding pass" })).toHaveLength(3);
  expect(sentTo("POST /payments")[0]?.body).toMatchObject({ holdIds: ["h_12A", "h_12B", "h_3C"] });
  const [mariaFlies, nikosFlies] = [
    { fullName: "Maria Papadaki", passport: "AB1234567" },
    { fullName: "Nikos Pappas", passport: "CD7654321" },
  ];
  expect(sentTo("POST /bookings")[0]?.body).toEqual({
    paymentId: "test_1",
    tickets: [
      { holdId: "h_12A", passenger: mariaFlies },
      { holdId: "h_12B", passenger: nikosFlies },
      { holdId: "h_3C", passenger: nikosFlies },
    ],
  });
});

test("a seat that ends during the payment page leaves the others and their names", async () => {
  signInPassenger();
  const later = heldSeats([flight, { "12B": 500_000 }]);
  later.body.now = new Date(Date.now() + 2000).toISOString();
  answers["GET /holds"] = [heldSeats([flight, { "12A": 1500, "12B": 500_000 }]), later];
  const user = open("/checkout");

  const second = within(await screen.findByRole("group", { name: "Passenger 2" }));
  await user.type(second.getByLabelText("Full name"), "Nikos");

  expect(await screen.findByText("The 10 minutes for 12A have ended.", undefined, { timeout: 4000 })).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Passenger 1" })).toBeNull();
  expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe("Nikos");
  expect(screen.getByRole("button", { name: /^Pay .69\.00$/ })).toBeTruthy();
});

test("a declined card can be replaced, and a real one is never sent", async () => {
  signInPassenger();
  answers["GET /holds"] = heldSeats([flight, { "12A": 500_000 }]);
  answers["POST /payments"] = [
    { status: 402, body: { code: "CARD_DECLINED", fields: ["cardNumber"] } },
    { status: 201, body: { paymentId: "test_2" } },
  ];
  answers["POST /bookings"] = { status: 201, body: [ticket] };
  const user = open("/checkout");

  await fillPayment(user, /Is declined/);
  expect(await screen.findByText("The bank declined this card. Use another one.")).toBeTruthy();

  const card = screen.getByLabelText("Card number");
  await user.clear(card);
  await user.type(card, "5555 6666 7777 8888");
  await user.click(screen.getByRole("button", { name: /^Pay .69\.00$/ }));
  expect(await screen.findByText("Use one of the test cards.")).toBeTruthy();
  expect(sentTo("POST /payments")).toHaveLength(1);

  await user.click(screen.getByRole("button", { name: /Pays/ }));
  await user.click(screen.getByRole("button", { name: /^Pay .69\.00$/ }));
  expect(await screen.findByText("K7MQ2X")).toBeTruthy();
});

test("a late payment explains that nothing was charged", async () => {
  signInPassenger();
  // The reminder and the page share the first answer
  answers["GET /holds"] = [heldSeats([flight, { "12A": 500_000 }]), heldSeats()];
  answers["POST /payments"] = { status: 409, body: { code: "HOLD_ENDED", fields: [] } };
  const user = open("/checkout");

  await fillPayment(user, /Pays/);

  expect(await screen.findByRole("heading", { name: "No seat waits for you" })).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("nothing was charged");
  expect(screen.getByRole("link", { name: "Search flights" })).toBeTruthy();
});

test("whoever scans a ticket sees whether it is valid", async () => {
  answers["GET /airports"] = airports;
  const { flightCode, origin, destination, departure, seat } = ticket;
  answers["GET /boarding/q3VbT0mZ8kXo1Yc5nR7sWg"] = {
    status: 200,
    body: { result: "CANCELLED", flightCode, origin, destination, departure, seat, passenger: "Maria P." },
  };
  open("/check/q3VbT0mZ8kXo1Yc5nR7sWg");

  expect(await screen.findByText("Cancelled ticket")).toBeTruthy();
  expect(screen.getByText("Maria P.")).toBeTruthy();
  expect(await screen.findByText("Athens to Thessaloniki")).toBeTruthy();
});

test("a code that Meltemi did not make is not a ticket", async () => {
  answers["GET /boarding/made-up"] = { status: 404, body: { code: "TICKET_UNKNOWN", fields: [] } };
  open("/check/made-up");

  expect(await screen.findByText("This is not a ticket of Meltemi.")).toBeTruthy();
});

test("a ticket of somebody else does not exist", async () => {
  signInPassenger();
  answers["GET /bookings/AAAAAA"] = { status: 404, body: { code: "BOOKING_NOT_FOUND", fields: [] } };
  open("/bookings/AAAAAA");

  expect(await screen.findByText("Your account has no booking with this code.")).toBeTruthy();
});

test("a passenger cancels a booking after a second question", async () => {
  signInPassenger();
  answers["GET /bookings/K7MQ2X"] = { status: 200, body: ticket };
  // The first answer gets lost on the way
  answers["POST /bookings/K7MQ2X/cancel"] = [{ status: 503 }, { status: 200, body: cancelled }];
  const user = open("/bookings/K7MQ2X");

  await user.click(await screen.findByRole("button", { name: "Cancel booking" }));
  await user.click(screen.getByRole("button", { name: "Keep booking" }));
  expect(sentTo("POST /bookings/K7MQ2X/cancel")).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: "Cancel booking" }));
  await user.click(screen.getByRole("button", { name: "Yes, cancel it" }));

  expect(await screen.findByText(/^Cancelled, .69\.00 refunded$/, undefined, { timeout: 3000 })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Cancel booking" })).toBeNull();
  // A cancelled ticket cannot be taken along
  expect(screen.queryByRole("img", { name: /^QR code/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Download PDF" })).toBeNull();
  const [first, second] = sentTo("POST /bookings/K7MQ2X/cancel");
  expect(first?.headers["Idempotency-Key"]).toMatch(/^[\w-]{36}$/);
  expect(second?.headers["Idempotency-Key"]).toBe(first?.headers["Idempotency-Key"]);
});

test("a passenger looks back and filters the bookings", async () => {
  signInPassenger();
  const rome = { ...cancelled, code: "R2MEAA", destination: "FCO", priceCents: 12900 };
  answers["GET /airports"] = {
    status: 200,
    body: [
      { code: "ATH", city: "Athens", area: "GREECE" },
      { code: "SKG", city: "Thessaloniki", area: "GREECE" },
      { code: "FCO", city: "Rome", area: "EUROPE" },
      { code: "RHO", city: "Rhodes", area: "GREECE" },
    ],
  };
  answers["GET /bookings/extremes"] = { status: 200, body: { mostExpensive: rome, cheapest: ticket } };
  answers["GET /bookings?sort=newest"] = { status: 200, body: [rome, ticket] };
  answers["GET /bookings?sort=oldest"] = { status: 200, body: [ticket, rome] };
  answers["GET /bookings?destination=RHO&sort=oldest"] = { status: 200, body: [] };
  const user = open("/");
  const tickets = () => screen.getAllByRole("link", { name: /^Ticket/ }).map((link) => link.textContent);

  await user.click(await screen.findByRole("link", { name: "My bookings" }));
  await screen.findByRole("link", { name: "Ticket R2MEAA" });
  expect(tickets()).toEqual(["Ticket R2MEAA", "Ticket K7MQ2X"]);
  expect(screen.getByRole("link", { name: "Athens to Rome, 12A" })).toBeTruthy();
  // Once among the most expensive and once in the list
  expect(screen.getAllByText(/^Cancelled, .129\.00 refunded$/)).toHaveLength(2);

  await user.selectOptions(screen.getByLabelText("Order"), "Oldest booking first");
  await waitFor(() => expect(tickets()).toEqual(["Ticket K7MQ2X", "Ticket R2MEAA"]));
  await user.selectOptions(screen.getByLabelText("Destination"), "Rhodes (RHO)");
  expect(await screen.findByText("You have no bookings to Rhodes.")).toBeTruthy();
});

test("a night flight in the large aircraft lands on another day", async () => {
  signInPassenger();
  const { heldSeats: _held, bookedSeats: _booked, ...result } = flight;
  const night = {
    ...result,
    code: "AT27081323",
    destination: "HND",
    departure: "2099-08-13T23:35:00",
    arrival: "2099-08-14T17:05:00",
    durationMinutes: 690,
  };
  const row = (number: number, letters: string) =>
    [...letters].map((letter) => ({ number: `${number}${letter}`, status: "FREE" }));
  answers["GET /flights/AT27081323/seats"] = {
    status: 200,
    body: { flight: night, now: new Date().toISOString(), myHolds: [], seats: [...row(37, "ACDEGHJK"), ...row(38, "ACJK")] },
  };
  open("/flights/AT27081323/seats");

  expect(await screen.findByRole("button", { name: "37G, middle, available" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "38J, aisle, available" })).toBeTruthy();
  expect(screen.getAllByRole("rowheader")).toHaveLength(2);
  expect(screen.getByText("23:35 to 17:05, next day")).toBeTruthy();
});

test("two cities without Athens have no flights, and the page says why", async () => {
  signInPassenger();
  answers["GET /flights?from=SKG&to=LHR&date=2099-08-13"] = { status: 200, body: [] };
  open("/?from=SKG&to=LHR&date=2099-08-13");

  expect(await screen.findByText(/^Our flights start or end in Athens/)).toBeTruthy();
});

test("a new passenger has no bookings yet", async () => {
  signInPassenger();
  answers["GET /bookings/extremes"] = { status: 200, body: { mostExpensive: null, cheapest: null } };
  open("/bookings");

  expect(await screen.findByText("You have no bookings yet.")).toBeTruthy();
});

const departure = {
  code: "AT27081310",
  origin: "ATH",
  destination: "SKG",
  stage: "CHECK_IN_OPEN",
  departure: "2027-08-13T10:00:00",
  expectedDeparture: "2027-08-13T10:00:00",
  arrival: "2027-08-13T10:55:00",
  expectedArrival: "2027-08-13T10:55:00",
  delayMinutes: 0,
  gate: "B1",
};
/** The time of the airline, this many days ahead of the real one. */
const world = (speed: number, daysAhead = 0) => ({
  status: 200,
  body: {
    now: new Date(Date.now() + daysAhead * 86_400_000).toISOString(),
    realNow: new Date().toISOString(),
    speed,
  },
});

test("an administrator makes time fast, and delays a flight", async () => {
  signInAdmin();
  answers["GET /world"] = world(1);
  answers["PUT /admin/world"] = world(60);
  answers["GET /airports/ATH/departures"] = { status: 200, body: [departure] };
  answers["PUT /admin/flights/AT27081310/operations"] = { status: 200, body: { ...departure, delayMinutes: 45 } };
  const user = open("/admin/control");

  // In real time nobody needs a notice about it
  expect(await screen.findByText("Real time in Athens")).toBeTruthy();
  expect(screen.queryByText("Simulated time in Athens:")).toBeNull();
  await user.click(screen.getByRole("button", { name: "60 times as fast" }));
  expect(await screen.findByText("Simulated time in Athens:")).toBeTruthy();
  expect(sentTo("PUT /admin/world")[0]?.body).toEqual({ speed: 60 });
  expect(screen.getByRole("button", { name: "60 times as fast" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: "Back to real time" })).toBeTruthy();

  expect(await screen.findByText("Check-in open")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Change AT27081310" }));
  await user.type(screen.getByLabelText("Delay in minutes"), "999");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("alert").textContent).toBe("Write a delay from 0 to 300 minutes.");
  expect(sentTo("PUT /admin/flights/AT27081310/operations")).toHaveLength(0);

  await user.clear(screen.getByLabelText("Delay in minutes"));
  await user.type(screen.getByLabelText("Delay in minutes"), "45");
  await user.clear(screen.getByLabelText("Gate"));
  await user.type(screen.getByLabelText("Gate"), "a7");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("The changes of AT27081310 were saved.")).toBeTruthy();
  expect(sentTo("PUT /admin/flights/AT27081310/operations")[0]?.body).toEqual({ delayMinutes: 45, gate: "A7" });
});

test("a flight that has left its gate offers no change", async () => {
  signInAdmin();
  answers["GET /world"] = world(1);
  answers["GET /airports/ATH/departures"] = {
    status: 200,
    body: [{ ...departure, stage: "TAXIING", delayMinutes: 20, expectedDeparture: "2027-08-13T10:20:00" }],
  };
  open("/admin/control");

  expect(await screen.findByText("Taxiing")).toBeTruthy();
  expect(screen.getByText("20 minutes late")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Change AT27081310" })).toBeNull();
});

test("a search starts from the day of the airline, not of the device", async () => {
  signInPassenger();
  answers["GET /world"] = world(1, 3);
  open("/");

  const date = (await screen.findByLabelText("Departure")) as HTMLInputElement;
  const inThreeDays = new Date(Date.now() + 3 * 86_400_000);
  await waitFor(() => expect(date.min).toBe(localDay(0, inThreeDays)));
  // The first suggestion is the tomorrow of the airline
  expect(date.value).toBe(localDay(1, inThreeDays));
  expect(await screen.findByText("Simulated time in Athens:")).toBeTruthy();
});

/** The same flight in the air: it took off ten minutes ago and lands in about half an hour. */
const flying = () => {
  const from = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  return {
    flight: { ...departure, stage: "CLIMBING" },
    starts: {
      CHECK_IN_OPEN: from(-1460),
      BOARDING: from(-60),
      GATE_CLOSED: from(-35),
      PUSHBACK: from(-20),
      TAXIING: from(-16),
      TAKEOFF: from(-10),
      CLIMBING: from(-9),
      CRUISING: from(3),
      DESCENDING: from(17),
      LANDED: from(29.5),
      ARRIVED: from(35),
      COMPLETED: from(65),
    },
  };
};

test("a visitor without an account sees the live flights and the board", async () => {
  answers["GET /airports"] = airports;
  answers["GET /world"] = world(1);
  answers["GET /flights/airborne"] = { status: 200, body: [flying()] };
  answers["GET /flights/AT27081310/status"] = { status: 200, body: flying() };
  answers["GET /airports/ATH/departures"] = {
    status: 200,
    body: [{ ...departure, delayMinutes: 45, expectedDeparture: "2027-08-13T10:45:00" }],
  };
  answers["GET /airports/ATH/arrivals"] = {
    status: 200,
    body: [{ ...departure, code: "TA27081309", origin: "SKG", destination: "ATH", stage: "GATE_CLOSED" }],
  };
  const user = open("/live");

  // Screen readers get a sentence instead of sixty letters that turn
  expect(
    await screen.findByRole("link", { name: "10:00, Thessaloniki, AT27081310, Gate B1, Delayed, New time 10:45" }),
  ).toBeTruthy();
  // In Greek and without the accent, on a page in English
  const search = screen.getByRole("searchbox", { name: "City, airport or flight" });
  await user.type(search, "\u03b8\u03b5\u03c3\u03c3\u03b1\u03bb\u03bf\u03bd\u03b9\u03ba\u03b7");
  expect(await screen.findByText("1 of 1 flights")).toBeTruthy();
  await user.clear(search);
  await user.type(search, "Rome");
  expect(screen.queryByRole("link", { name: /AT27081310/ })).toBeNull();
  expect(screen.getByText("0 of 1 flights")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Clear the search" }));
  expect(screen.getByRole("link", { name: /AT27081310/ })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Arrivals" }));
  // The gate in the other city, and that it is closed, do not help who waits here
  expect(await screen.findByRole("link", { name: "10:55, Thessaloniki, TA27081309, Scheduled" })).toBeTruthy();

  await user.click(screen.getByRole("button", { name: /^Athens to Thessaloniki/ }));
  expect(await screen.findByText("Altitude")).toBeTruthy();
  expect(screen.getByText("30 min")).toBeTruthy();
  await user.click(screen.getByRole("link", { name: "Flight status" }));
  expect(await screen.findByRole("heading", { name: "Step by step" })).toBeTruthy();
  expect(screen.getByText("Lands in 30 min")).toBeTruthy();
  const current = screen.getAllByRole("listitem").find((item) => item.getAttribute("aria-current") === "step");
  expect(current?.textContent).toMatch(/^Take-off/);
});

test("a ticket shows the gate and the new time of its flight", async () => {
  signInPassenger();
  answers["GET /bookings/K7MQ2X"] = { status: 200, body: ticket };
  answers["GET /flights/AT27081310/status"] = {
    status: 200,
    body: { ...flying(), flight: { ...departure, stage: "BOARDING", delayMinutes: 45, expectedDeparture: "2027-08-13T10:45:00" } },
  };
  open("/bookings/K7MQ2X");

  const notice = await screen.findByRole("link", { name: /Flight status/ });
  expect(notice.textContent).toContain("Boarding");
  expect(notice.textContent).toContain("Gate B1");
  expect(notice.textContent).toContain("New time 10:45");
});

test("a passenger checks in, and the ticket says so", async () => {
  signInPassenger();
  const checkedIn = { ...ticket, checkedIn: true };
  answers["GET /bookings/K7MQ2X"] = [
    { status: 200, body: { ...ticket, canCheckIn: true } },
    { status: 200, body: checkedIn },
  ];
  // The first answer gets lost on the way
  answers["POST /bookings/K7MQ2X/check-in"] = [{ status: 503 }, { status: 200, body: checkedIn }];
  const user = open("/bookings/K7MQ2X");

  await user.click(await screen.findByRole("button", { name: "Check in for seat 12A" }));

  expect(
    await screen.findByText("Checked in: 12A. Show the QR code at the gate.", undefined, { timeout: 3000 }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Check in for seat 12A" })).toBeNull();
  expect(sentTo("POST /bookings/K7MQ2X/check-in")).toHaveLength(2);
});

test("a family checks in with one press, except for the flight back", async () => {
  signInPassenger();
  const trip = [
    { ...ticket, tripSize: 3, canCheckIn: true },
    { ...ticket, code: "P3NQ7R", tripSize: 3, seat: "12B", passenger: "Nikos Papadakis", canCheckIn: true },
    // Its check-in opens days later
    { ...ticket, code: "V8KD4T", tripSize: 3, flightCode: "TA27082012", origin: "SKG", destination: "ATH" },
  ];
  answers["GET /bookings/trips/K7MQ2X"] = { status: 200, body: trip };
  answers["POST /bookings/K7MQ2X/check-in"] = { status: 200, body: trip[0] };
  answers["POST /bookings/P3NQ7R/check-in"] = { status: 200, body: trip[1] };
  const user = open("/trips/K7MQ2X");

  await user.click(await screen.findByRole("button", { name: "Check in 2 tickets" }));

  await waitFor(() => expect(sentTo("POST /bookings/P3NQ7R/check-in")).toHaveLength(1));
  expect(sentTo("POST /bookings/K7MQ2X/check-in")).toHaveLength(1);
  expect(sentTo("POST /bookings/V8KD4T/check-in")).toHaveLength(0);
});

test("the gate lets a ticket through once, also when its answer gets lost", async () => {
  signInAdmin();
  const waiting = { seat: "12A", passenger: "Maria Papadaki", checkedIn: true, boarded: false };
  const missing = { seat: "14C", passenger: "Nikos Papadakis", checkedIn: false, boarded: false };
  const scanned = { flightCode: "AT27081310", seat: "12A", passenger: "Maria Papadaki" };
  const moment = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  answers["GET /world"] = world(1);
  answers["GET /flights/AT27081310/status"] = {
    status: 200,
    body: {
      flight: { ...departure, stage: "BOARDING" },
      starts: { BOARDING: moment(-10), GATE_CLOSED: moment(14.5) },
    },
  };
  answers["GET /admin/flights/AT27081310/passengers"] = [
    { status: 200, body: [waiting, missing] },
    { status: 200, body: [{ ...waiting, boarded: true }, missing] },
  ];
  answers["POST /admin/flights/AT27081310/boarding"] = [
    { status: 503 },
    { status: 200, body: { ...scanned, result: "BOARDED", boardedAt: "2027-08-13T09:30:00" } },
    { status: 200, body: { ...scanned, result: "ALREADY_BOARDED", boardedAt: "2027-08-13T09:30:00" } },
    { status: 404, body: { code: "TICKET_UNKNOWN", fields: [] } },
  ];
  const user = open("/admin/gate/AT27081310");

  expect(await screen.findByText("0 of 2 on board")).toBeTruthy();
  expect(screen.getByText("The gate closes in 15 min")).toBeTruthy();
  const code = screen.getByLabelText("Booking code");
  await user.type(code, "http://localhost:5173/check/q3VbT0mZ8kXo1Yc5nR7sWg{Enter}");

  expect(await screen.findByText("Welcome on board", undefined, { timeout: 3000 })).toBeTruthy();
  expect(await screen.findByText("1 of 2 on board")).toBeTruthy();
  const [first, second] = sentTo("POST /admin/flights/AT27081310/boarding");
  expect(first?.body).toMatchObject({ ticket: "q3VbT0mZ8kXo1Yc5nR7sWg" });
  // The same scan, so the API can give the same answer
  expect(second?.body).toEqual(first?.body);

  await user.type(code, "K7MQ2X{Enter}");
  expect(await screen.findByText("This ticket has been used")).toBeTruthy();
  expect(screen.getByText("It passed the gate at 09:30.")).toBeTruthy();
  expect(sentTo("POST /admin/flights/AT27081310/boarding")[2]?.body).not.toEqual(first?.body);

  await user.type(code, "nothing{Enter}");
  expect((await screen.findByRole("alert")).textContent).toBe("This is not a ticket of Meltemi.");
});

test("a gate without a camera still has a field for the code", async () => {
  signInAdmin();
  answers["GET /world"] = world(1);
  answers["GET /flights/AT27081310/status"] = {
    status: 200,
    body: { flight: departure, starts: { BOARDING: "2099-08-13T06:20:00Z", GATE_CLOSED: "2099-08-13T06:45:00Z" } },
  };
  answers["GET /admin/flights/AT27081310/passengers"] = { status: 200, body: [] };
  const user = open("/admin/gate/AT27081310?ticket=K7MQ2X");

  await user.click(await screen.findByRole("button", { name: "Scan with the camera" }));

  expect((await screen.findByRole("alert")).textContent).toMatch(/^This device has no camera/);
  expect((screen.getByLabelText("Booking code") as HTMLInputElement).value).toBe("K7MQ2X");
  expect(screen.getByText("Nobody has bought a seat on this flight.")).toBeTruthy();
});

test("the status page says that people can book without Redis and RabbitMQ", async () => {
  answers["GET /status"] = { status: 200, body: { ...healthy, cache: "DOWN", messages: "DOWN" } };
  open("/status");

  expect(await screen.findByText("Away, MongoDB answers alone")).toBeTruthy();
  expect(screen.getByText("Away, notifications wait")).toBeTruthy();
  expect(screen.getByText(/^Running/)).toBeTruthy();
});

test("the bell counts what a passenger has not seen", async () => {
  signInPassenger();
  const news = { destination: "SKG", seat: "12A", priceCents: 6900, bookingCode: "K7MQ2X" };
  const ready = { ...news, id: "e1", type: "BOOKING_CONFIRMED", createdAt: "2026-08-01T08:00:00Z", read: true };
  const back = { ...news, id: "e2", type: "BOOKING_CANCELLED", createdAt: "2026-08-02T08:00:00Z", read: false };
  answers["GET /notifications"] = [
    { status: 200, body: [back, ready] },
    { status: 200, body: [{ ...back, read: true }, ready] },
  ];
  answers["POST /notifications/read"] = { status: 204 };
  answers["GET /bookings/K7MQ2X"] = { status: 200, body: ticket };
  const user = open("/account");

  await user.click(await screen.findByRole("button", { name: "Notifications, 1 new" }));

  expect(await screen.findByText("Your ticket to Thessaloniki was cancelled")).toBeTruthy();
  expect(screen.getByText(/^.69\.00 went back to your card$/)).toBeTruthy();
  expect(await screen.findByRole("button", { name: "Notifications" })).toBeTruthy();
  // Only the one that was new
  expect(sentTo("POST /notifications/read").map((request) => request.body)).toEqual([{ ids: ["e2"] }]);

  await user.click(screen.getByRole("link", { name: /Your ticket to Thessaloniki is ready/ }));
  expect(screen.queryByText("Your ticket to Thessaloniki is ready")).toBeNull();
});

const simulation = {
  runId: "r1",
  scenario: "SOLD_OUT",
  state: "DONE",
  elapsedMs: 4210,
  travellers: 1000,
  cabins: [{ flight: "AT27013010", destination: "SKG", seats: "B".repeat(220) }],
  counts: { TICKETS: 220, TOLD_SOLD_OUT: 780 },
  events: [{ atMs: 0, what: "EVERYBODY_STARTS", who: null, detail: null, tookMs: null }],
  speed: { answers: 1500, perSecond: 356, halfMs: 40, most95Ms: 900, most99Ms: 1800, longestMs: 2100 },
  checks: [{ rule: "NO_SEAT_TWICE", ok: true }],
};

test("a visitor starts a simulation and watches it until the verdict", async () => {
  answers["GET /airports"] = airports;
  const early = { ...simulation, state: "RUNNING", counts: {}, speed: null, checks: [], elapsedMs: 0 };
  answers["GET /simulation"] = [
    { status: 204 },
    { status: 200, body: { ...early, cabins: [{ ...simulation.cabins[0], seats: `BH${"F".repeat(218)}` }] } },
    { status: 200, body: simulation },
  ];
  answers["POST /simulation"] = { status: 202, body: { ...early, state: "PREPARING", cabins: [] } };
  const user = open("/simulation");

  await user.click(await screen.findByRole("button", { name: "Launch: A thousand people, one flight" }));

  expect(await screen.findByText("1 of 220 seats")).toBeTruthy();
  // Only one at a time
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Launch: The bank goes away" }).disabled).toBe(true);
  expect(await screen.findByText("Meltemi kept every promise")).toBeTruthy();
  expect(screen.getByText("220 of 220 seats")).toBeTruthy();
  expect(screen.getByText("No seat was sold twice")).toBeTruthy();
  expect(screen.getByText("1,800 ms")).toBeTruthy();
  expect(sentTo("POST /simulation")[0]?.body).toEqual({ scenario: "SOLD_OUT" });
});

test("a broken promise is not hidden, and a server without a demo says so", async () => {
  answers["GET /airports"] = airports;
  answers["GET /simulation"] = {
    status: 200,
    body: { ...simulation, checks: [{ rule: "NOBODY_PAID_TWICE", ok: false }, ...simulation.checks] },
  };
  open("/simulation");
  expect(await screen.findByText("Meltemi broke a promise")).toBeTruthy();
  cleanup();

  answers["GET /simulation"] = { status: 404, body: { code: "SIMULATION_OFF", fields: [] } };
  open("/simulation");
  expect(await screen.findByText("The simulation is switched off on this server.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Launch/ })).toBeNull();
});
