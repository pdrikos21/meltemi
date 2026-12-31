import type { Airport, Flight as FlightView, Report, SearchResult, World } from "../api";
import { addDays, dayOf, localTime } from "../format";
import { AIRPORTS } from "./cities";
import { board, bookingView, checkIn, lookAt, passengersOf } from "./boarding";
import { cabinOf, extraCents } from "./cabin";
import { DAY, instantText, localText, MINUTE, momentOf, REAL_TIME, withSpeed, worldNow, worldSpeed } from "./clock";
import {
  boardOf,
  codeOf,
  courseOf,
  type Flight,
  isAirport,
  isInTheAir,
  stageAt,
  statusOf,
  step,
  zoneOf,
} from "./flights";
import { Refusal } from "./refusal";
import * as sales from "./sales";
import type { Now, TicketWish } from "./sales";
import type { Simulations } from "./simulation";
import type { Account, State, Store, Ticket } from "./state";

/** Who is signed in. Every tab remembers its own person, so two tabs can be two passengers. */
export type Session = { get(): string | null; set(accountId: string | null): void };

type Body = Record<string, unknown>;
type Request = {
  state: State;
  now: Now;
  /** The parts of the address that the pattern caught */
  parts: string[];
  query: URLSearchParams;
  body: Body;
  key: string;
  account: Account | null;
  session: Session;
  /** A new secret and its hash, only for the requests that give one to a person */
  fresh: { plain: string; sealed: string };
};
type Access = "everybody" | "signed in" | "passenger" | "admin";
type Route = { method: string; path: RegExp; access: Access; answer: (request: Request) => unknown };

const route = (method: string, path: string, access: Access, answer: Route["answer"]): Route => ({
  method,
  path: new RegExp(`^${path.replaceAll("*", "([^/]+)")}$`),
  access,
  answer,
});

// ---------- Reading what was asked ----------

const text = (body: Body, field: string) => {
  const value = body[field];
  if (typeof value !== "string" || value.trim() === "") throw new Refusal(400, "VALIDATION_FAILED", field);
  return value;
};
const wholeNumber = (body: Body, field: string, most: number) => {
  const value = body[field];
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > most) {
    throw new Refusal(400, "VALIDATION_FAILED", field);
  }
  return value;
};
const airport = (value: unknown, field: string) => {
  if (!isAirport(value)) throw new Refusal(400, "VALIDATION_FAILED", field);
  return value;
};
const day = (value: string | null, field: string) => {
  if (!value || !/^\d{4}-\d\d-\d\d$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Refusal(400, "VALIDATION_FAILED", field);
  }
  return value;
};
const me = (account: Account | null) => {
  if (!account) throw new Refusal(401, "NOT_SIGNED_IN");
  return account;
};

// ---------- Flights ----------

function times(flight: Flight) {
  return {
    departure: localText(flight.departureAt, zoneOf(flight.origin)),
    arrival: localText(flight.departureAt + flight.durationMinutes * MINUTE, zoneOf(flight.destination)),
  };
}

function searchResult(state: State, now: Now, flight: Flight): SearchResult {
  const { code, origin, destination, durationMinutes, priceCents } = flight;
  const { free, lowestPriceCents } = sales.countSeats(state, flight, now);
  return {
    code,
    origin,
    destination,
    ...times(flight),
    durationMinutes,
    priceCents,
    lowestPriceCents,
    availableSeats: free,
  };
}

function adminView(state: State, now: Now, flight: Flight): FlightView {
  const { code, origin, destination, durationMinutes, priceCents } = flight;
  const { free, held, booked, soldCents } = sales.countSeats(state, flight, now);
  return {
    code,
    origin,
    destination,
    ...times(flight),
    durationMinutes,
    priceCents,
    availableSeats: free,
    heldSeats: held,
    bookedSeats: booked,
    soldCents,
  };
}

const byDeparture = (one: Flight, other: Flight) =>
  one.departureAt - other.departureAt || one.code.localeCompare(other.code);

const flightOr404 = (state: State, now: Now, code = "") => {
  const flight = sales.findFlight(state, now, code);
  if (!flight) throw new Refusal(404, "FLIGHT_NOT_FOUND");
  return flight;
};

const withFreeSeats = ({ state, now, query }: Request) => {
  const from = airport(query.get("from"), "from");
  const to = airport(query.get("to"), "to");
  if (from === to) throw new Refusal(400, "VALIDATION_FAILED", "to");
  return sales
    .allFlights(state, now)
    .filter((flight) => flight.origin === from && flight.destination === to && sales.isOnSale(flight, now))
    .toSorted(byDeparture)
    .map((flight) => searchResult(state, now, flight))
    .filter(({ availableSeats }) => availableSeats > 0);
};

const upcoming = (state: State, now: Now) =>
  sales
    .allFlights(state, now)
    .filter(({ departureAt }) => departureAt > now.world)
    .toSorted(byDeparture);

function destinations({ state, now, query }: Request) {
  const from = airport(query.get("from"), "from");
  const best = new Map<string, SearchResult>();
  for (const flight of sales.allFlights(state, now).toSorted(byDeparture)) {
    if (flight.origin !== from || !sales.isOnSale(flight, now) || flight.departureAt > now.world + 31 * DAY) continue;
    const offer = searchResult(state, now, flight);
    const known = best.get(flight.destination);
    if (offer.availableSeats > 0 && (!known || offer.lowestPriceCents < known.lowestPriceCents)) {
      best.set(flight.destination, offer);
    }
  }
  return [...best.values()]
    .toSorted((one, other) => one.lowestPriceCents - other.lowestPriceCents)
    .map(({ destination, lowestPriceCents, departure, durationMinutes }) => ({
      airport: destination,
      lowestPriceCents,
      date: dayOf(departure),
      durationMinutes,
    }));
}

/** Changes a flight only while all of its seats are free. */
function whileEmpty({ state, now, parts: [code] }: Request, change: (flight: Flight) => void): Flight {
  const flight = flightOr404(state, now, code);
  const { booked, held } = sales.countSeats(state, flight, now);
  if (booked + held > 0) throw new Refusal(409, "SEATS_TAKEN");
  const touched = sales.touch(state, flight).flight;
  change(touched);
  return touched;
}

function createFlight({ state, now, body }: Request) {
  const origin = airport(body.origin, "origin");
  const destination = airport(body.destination, "destination");
  if (origin === destination) throw new Refusal(400, "VALIDATION_FAILED", "destination");
  const departure = text(body, "departure");
  const departureAt = momentOf(departure, zoneOf(origin));
  const skipped = localTime(departureAt, zoneOf(origin)) !== departure.slice(0, 16);
  if (Number.isNaN(departureAt) || skipped || departureAt <= now.world) {
    throw new Refusal(400, "VALIDATION_FAILED", "departure");
  }
  const code = codeOf(origin, destination, departure);
  const known = state.touched[code] ?? sales.findFlight(state, now, code);
  if (known) throw new Refusal(409, "FLIGHT_CODE_TAKEN", "departure");
  const flight: Flight = {
    code,
    origin,
    destination,
    departureAt,
    durationMinutes: wholeNumber(body, "durationMinutes", 1_440),
    priceCents: wholeNumber(body, "priceCents", 10_000_000),
    crowd: 0,
    gate: null,
    delayMinutes: null,
    archived: false,
  };
  sales.touch(state, flight);
  return adminView(state, now, flight);
}

function changeOperations({ state, now, parts: [code], body }: Request) {
  const flight = flightOr404(state, now, code);
  if (step(stageAt(flight, now.world)) >= step("PUSHBACK")) throw new Refusal(409, "FLIGHT_DEPARTED");
  const { delayMinutes, gate } = body;
  if (delayMinutes !== null && !(Number.isInteger(delayMinutes) && Number(delayMinutes) >= 0 && Number(delayMinutes) <= 300)) {
    throw new Refusal(400, "VALIDATION_FAILED", "delayMinutes");
  }
  if (gate !== null && !/^[A-Z]?[1-9]\d?$/.test(String(gate))) throw new Refusal(400, "VALIDATION_FAILED", "gate");
  const { flight: touched } = sales.touch(state, flight);
  touched.delayMinutes = delayMinutes as number | null;
  touched.gate = gate as string | null;
  return statusOf(touched, now.world);
}

function report({ state, now }: Request): Report {
  const flights = upcoming(state, now);
  const seats = { flights: flights.length, seats: 0, booked: 0, held: 0 };
  const sold = { count: 0, cents: 0 };
  const refunded = { count: 0, cents: 0 };
  for (const flight of flights) {
    const { free, booked, held, soldCents } = sales.countSeats(state, flight, now);
    seats.seats += free + booked + held;
    seats.booked += booked;
    seats.held += held;
    sold.count += booked;
    sold.cents += soldCents;
  }
  const codes = new Set(flights.map(({ code }) => code));
  for (const { cancelled, priceCents, flight } of state.tickets) {
    if (cancelled) {
      refunded.count++;
      refunded.cents += priceCents;
    }
    // The seats above already have the tickets of the coming flights
    if (cancelled || !codes.has(flight.code)) {
      sold.count++;
      sold.cents += priceCents;
    }
  }
  return { sold, refunded, upcoming: seats };
}

// ---------- Accounts ----------

const accountView = ({ email, username, fullName, role, mustChangePassword }: Account) => ({
  email,
  username,
  fullName,
  role,
  mustChangePassword,
});

function register({ state, body }: Request) {
  const account: Account = {
    id: crypto.randomUUID(),
    email: text(body, "email").trim().toLowerCase(),
    username: text(body, "username").trim().toLowerCase(),
    fullName: text(body, "fullName").trim(),
    passport: text(body, "passport").trim().toUpperCase(),
    role: "PASSENGER",
    secret: text(body, "password"),
    mustChangePassword: false,
    reopenSecret: null,
  };
  const same = (field: "email" | "username" | "passport") =>
    state.accounts.some((other) => other[field] === account[field]);
  if (same("email")) throw new Refusal(409, "EMAIL_TAKEN", "email");
  if (same("username")) throw new Refusal(409, "USERNAME_TAKEN", "username");
  if (same("passport")) throw new Refusal(409, "PASSPORT_TAKEN", "passport");
  state.accounts.push(account);
  return accountView(account);
}

function login({ state, body, session }: Request) {
  const name = text(body, "login").trim().toLowerCase();
  const account = state.accounts.find(({ email, username }) => email === name || username === name);
  if (!account || account.reopenSecret !== null || account.secret !== body.password) {
    throw new Refusal(401, "INVALID_CREDENTIALS");
  }
  session.set(account.id);
  return accountView(account);
}

function changePassword({ account, body }: Request) {
  const person = me(account);
  if (person.secret !== body.currentPassword) throw new Refusal(400, "WRONG_PASSWORD", "currentPassword");
  if (body.newPassword === body.currentPassword) throw new Refusal(400, "SAME_PASSWORD", "newPassword");
  person.secret = text(body, "newPassword");
  person.mustChangePassword = false;
  return accountView(person);
}

function deactivate({ account, body, session, fresh }: Request) {
  const person = me(account);
  if (person.secret !== body.password) throw new Refusal(400, "WRONG_PASSWORD", "password");
  person.reopenSecret = fresh.sealed;
  session.set(null);
  return { code: fresh.plain };
}

function reactivate({ state, body }: Request) {
  const passport = text(body, "passport").trim().toUpperCase();
  const account = state.accounts.find((one) => one.passport === passport);
  if (!account?.reopenSecret || account.reopenSecret !== body.code) throw new Refusal(401, "REACTIVATION_FAILED");
  account.reopenSecret = null;
}

function createAdmin({ state, body, fresh }: Request) {
  const email = text(body, "email").trim().toLowerCase();
  if (state.accounts.some((other) => other.email === email)) throw new Refusal(409, "EMAIL_TAKEN", "email");
  state.accounts.push({
    id: crypto.randomUUID(),
    email,
    username: null,
    fullName: text(body, "fullName").trim(),
    passport: null,
    role: "ADMIN",
    secret: fresh.sealed,
    mustChangePassword: true,
    reopenSecret: null,
  });
  return { email, temporaryPassword: fresh.plain };
}

// ---------- Tickets ----------

const ticketsOf = ({ state, account }: Request) =>
  state.tickets.filter(({ userId }) => userId === account?.id).toSorted((one, other) => other.bookedAt - one.bookedAt);

function ticketOr404(request: Request): Ticket {
  const ticket = ticketsOf(request).find(({ code }) => code === request.parts[0]);
  if (!ticket) throw new Refusal(404, "BOOKING_NOT_FOUND");
  return ticket;
}

const view = ({ state, now }: Request, ticket: Ticket) => bookingView(state, now, ticket);

function trip(request: Request) {
  const tickets = ticketsOf(request)
    .filter(({ tripCode }) => tripCode === request.parts[0])
    .toSorted((one, other) => byDeparture(one.flight, other.flight));
  if (tickets.length === 0) throw new Refusal(404, "BOOKING_NOT_FOUND");
  return tickets.map((ticket) => view(request, ticket));
}

function history(request: Request) {
  const wanted = request.query.get("destination");
  const found = ticketsOf(request).filter(({ flight }) => !wanted || flight.destination === wanted);
  return (request.query.get("sort") === "oldest" ? found.toReversed() : found).map((ticket) => view(request, ticket));
}

function extremes(request: Request) {
  // The oldest one when several have the same price
  const sorted = ticketsOf(request)
    .toReversed()
    .toSorted((one, other) => one.priceCents - other.priceCents);
  const cheapest = sorted[0];
  const expensive = sorted.find(({ priceCents }) => priceCents === sorted.at(-1)?.priceCents);
  return {
    mostExpensive: expensive ? view(request, expensive) : null,
    cheapest: cheapest ? view(request, cheapest) : null,
  };
}

const holdView = (hold: { holdId: string; seat: string; expiresAt: number }) => ({
  ...hold,
  expiresAt: instantText(hold.expiresAt),
});

function seatMap({ state, now, account, parts: [code] }: Request) {
  const flight = flightOr404(state, now, code);
  if (!sales.isOnSale(flight, now)) throw new Refusal(404, "FLIGHT_NOT_FOUND");
  const person = me(account).id;
  return {
    flight: searchResult(state, now, flight),
    now: instantText(now.real),
    seats: cabinOf(flight).seats.map((number) => {
      const taken = sales.takenBy(state, flight, number, now);
      const extra = extraCents(flight, number);
      const status = !taken ? "FREE" : taken.state === "BOOKED" ? "BOOKED" : taken.holder === person ? "MINE" : "HELD";
      return { number, status, ...(extra > 0 && { extraCents: extra }) };
    }),
    myHolds: sales.holdsOn(state, flight, person, now).map(holdView),
  };
}

function checkout({ state, now, account }: Request) {
  const person = me(account).id;
  return {
    now: instantText(now.real),
    flights: Object.values(state.touched)
      .map(({ flight }) => flight)
      .filter((flight) => sales.isOnSale(flight, now) && sales.holdsOn(state, flight, person, now).length > 0)
      .toSorted(byDeparture)
      .map((flight) => ({
        flight: searchResult(state, now, flight),
        holds: sales.holdsOn(state, flight, person, now).map(holdView),
      })),
  };
}

// ---------- The time of the airline ----------

const world = ({ state, now }: Request): World => ({
  now: instantText(worldNow(state.world, now.real)),
  realNow: instantText(now.real),
  speed: worldSpeed(state.world, now.real),
});

function changeSpeed(request: Request) {
  const setting = withSpeed(request.state.world, request.now.real, Number(request.body.speed));
  if (!setting) throw new Refusal(400, "VALIDATION_FAILED", "speed");
  request.state.world = setting;
  return world(request);
}

// ---------- Every address of the API that the web app uses ----------

const ROUTES: Route[] = [
  route("GET", "/auth/me", "signed in", ({ account }) => accountView(me(account))),
  route("POST", "/auth/register", "everybody", register),
  route("POST", "/auth/login", "everybody", login),
  route("POST", "/auth/logout", "everybody", ({ session }) => session.set(null)),
  route("POST", "/auth/change-password", "signed in", changePassword),
  route("POST", "/accounts/me/deactivate", "passenger", deactivate),
  route("POST", "/accounts/reactivate", "everybody", reactivate),

  route("GET", "/airports", "everybody", (): Airport[] => AIRPORTS),
  route("GET", "/airports/*/(departures|arrivals)", "everybody", ({ state, now, parts: [code, direction = ""] }) =>
    boardOf(sales.allFlights(state, now), airport(code, "airport"), direction, now.world),
  ),
  route("GET", "/destinations", "everybody", destinations),
  route("GET", "/flights", "signed in", (request) => {
    const wanted = day(request.query.get("date"), "date");
    return withFreeSeats(request).filter(({ departure }) => dayOf(departure) === wanted);
  }),
  route("GET", "/flights/days", "signed in", (request) => {
    const start = day(request.query.get("start"), "start");
    const flights = withFreeSeats(request);
    return Array.from({ length: Math.min(31, Number(request.query.get("days"))) }, (_, i) => {
      const date = addDays(start, i);
      const prices = flights.filter(({ departure }) => dayOf(departure) === date).map((one) => one.lowestPriceCents);
      return { date, lowestPriceCents: prices.length > 0 ? Math.min(...prices) : null };
    });
  }),
  route("GET", "/flights/airborne", "everybody", ({ state, now }) =>
    sales
      .allFlights(state, now)
      .filter((flight) => isInTheAir(flight, now.world))
      .map((flight) => courseOf(flight, now.world))
      .toSorted((one, other) => one.starts.ARRIVED.localeCompare(other.starts.ARRIVED)),
  ),
  route("GET", "/flights/*/status", "everybody", ({ state, now, parts: [code] }) =>
    courseOf(flightOr404(state, now, code), now.world),
  ),
  route("GET", "/flights/*/seats", "signed in", seatMap),

  route("POST", "/flights/*/holds", "passenger", ({ state, now, account, key, parts: [code = ""], body }) =>
    holdView(sales.holdSeat(state, now, me(account).id, key, code, text(body, "seat"))),
  ),
  route("GET", "/holds", "passenger", checkout),
  route("DELETE", "/holds/*", "passenger", ({ state, account, parts: [holdId = ""] }) =>
    sales.release(state, me(account).id, holdId),
  ),
  route("POST", "/payments", "passenger", ({ state, now, account, body }) => {
    const payment = sales.pay(state, now, me(account).id, body.holdIds as string[], text(body, "cardNumber"));
    return { paymentId: payment.id, cardLast4: payment.cardLast4, amountCents: payment.amountCents };
  }),
  route("POST", "/bookings", "passenger", (request) => {
    const { state, now, account, key, body } = request;
    const tickets = body.tickets as TicketWish[];
    return sales
      .confirm(state, now, me(account).id, key, text(body, "paymentId"), tickets)
      .map((ticket) => view(request, ticket));
  }),
  route("GET", "/bookings", "passenger", history),
  route("GET", "/bookings/extremes", "passenger", extremes),
  route("GET", "/bookings/trips/*", "passenger", trip),
  route("GET", "/bookings/*", "passenger", (request) => view(request, ticketOr404(request))),
  route("POST", "/bookings/*/cancel", "passenger", (request) => {
    const { state, now, account, key } = request;
    return view(request, sales.cancel(state, now, me(account).id, key, ticketOr404(request)));
  }),
  route("POST", "/bookings/*/check-in", "passenger", (request) =>
    view(request, checkIn(request.state, request.now, ticketOr404(request))),
  ),
  route("GET", "/boarding/*", "everybody", ({ state, now, parts: [token = ""] }) => lookAt(state, now, token)),
  route("GET", "/notifications", "passenger", ({ state, account }) =>
    state.news.filter(({ userId }) => userId === account?.id).slice(0, 20),
  ),
  route("POST", "/notifications/read", "passenger", ({ state, account, body }) => {
    const ids = body.ids as string[];
    for (const one of state.news) if (one.userId === account?.id && ids.includes(one.id)) one.read = true;
  }),

  route("GET", "/world", "everybody", world),
  route("PUT", "/admin/world", "admin", changeSpeed),
  route("DELETE", "/admin/world", "admin", (request) => {
    request.state.world = REAL_TIME;
    return world(request);
  }),
  route("GET", "/admin/flights", "admin", ({ state, now }) =>
    upcoming(state, now).map((flight) => adminView(state, now, flight)),
  ),
  route("POST", "/admin/flights", "admin", createFlight),
  route("PATCH", "/admin/flights/*/price", "admin", (request) => {
    const priceCents = wholeNumber(request.body, "priceCents", 10_000_000);
    const flight = whileEmpty(request, (one) => {
      one.priceCents = priceCents;
    });
    return adminView(request.state, request.now, flight);
  }),
  route("DELETE", "/admin/flights/*", "admin", (request) => {
    whileEmpty(request, (one) => {
      one.archived = true;
    });
  }),
  route("PUT", "/admin/flights/*/operations", "admin", changeOperations),
  route("GET", "/admin/flights/*/passengers", "admin", ({ state, now, parts: [code] }) =>
    passengersOf(state, now, flightOr404(state, now, code)),
  ),
  route("POST", "/admin/flights/*/boarding", "admin", ({ state, now, parts: [code], body }) =>
    board(state, now, flightOr404(state, now, code), text(body, "ticket"), text(body, "scanId")),
  ),
  route("GET", "/admin/reports", "admin", report),
  route("POST", "/admin/users", "admin", createAdmin),
];

function allow(access: Access, account: Account | null) {
  if (access === "everybody") return;
  const role = me(account).role;
  if (access === "signed in") return;
  // Whoever still has a temporary password has no role yet
  if (account?.mustChangePassword || role !== (access === "admin" ? "ADMIN" : "PASSENGER")) {
    throw new Refusal(403, "FORBIDDEN");
  }
}

// ---------- Passwords ----------

const SECRET_FIELDS = ["password", "currentPassword", "newPassword", "code"];

/** A slow hash, so the database of the browser never contains a password that somebody typed. */
export async function seal(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", bytes.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes.encode(salt), iterations: 100_000 },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sealed(body: Body, salt: string): Promise<Body> {
  const copy = { ...body };
  for (const field of SECRET_FIELDS) {
    if (typeof copy[field] === "string") copy[field] = await seal(copy[field], salt);
  }
  return copy;
}

// ---------- One request ----------

type Parts = {
  store: Store;
  session: Session;
  simulations: Simulations;
  /** What waiting feels like: 1 for people, 0 for tests */
  pace: number;
  clock?: () => number;
};

/** Answers a request of the web app like the API would do it, with the same statuses, codes and shapes. */
export async function answer(
  { store, session, simulations, pace, clock = Date.now }: Parts,
  path: string,
  init: RequestInit,
): Promise<Response> {
  const method = init.method ?? "GET";
  const [address = "", query = ""] = path.split("?");
  const json = (status: number, value: unknown) =>
    value === undefined || value === null
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
  // A payment takes a moment, and everything else answers at once
  await new Promise((resolve) => setTimeout(resolve, (address === "/payments" ? 600 : 40) * pace));
  init.signal?.throwIfAborted();

  const nowOf = (state: State): Now => {
    const real = clock();
    return { real, world: worldNow(state.world, real) };
  };
  try {
    const raw = typeof init.body === "string" ? (JSON.parse(init.body) as Body) : {};
    if (address === "/simulation") {
      if (method !== "POST") return json(200, simulations.view());
      const { world: at } = nowOf(await store.read());
      return json(202, simulations.start(raw.scenario as never, at, pace));
    }
    const found = ROUTES.find((one) => one.method === method && one.path.test(address));
    if (!found) throw new Refusal(404, "NOT_FOUND");
    const { salt } = await store.read();
    const body = await sealed(raw, salt);
    const plain = sales.secretCode();
    const givesSecret = /^\/(admin\/users|accounts\/me\/deactivate)$/.test(address);
    const fresh = { plain, sealed: givesSecret ? await seal(plain, salt) : "" };
    const work = (state: State) => {
      const account = state.accounts.find(({ id, reopenSecret }) => id === session.get() && reopenSecret === null) ?? null;
      allow(found.access, account);
      return found.answer({
        state,
        now: nowOf(state),
        parts: found.path.exec(address)?.slice(1).map(decodeURIComponent) ?? [],
        query: new URLSearchParams(query),
        body,
        key: new Headers(init.headers).get("Idempotency-Key") ?? "",
        account,
        session,
        fresh,
      });
    };
    const value = method === "GET" ? work(await store.read()) : await store.change(work);
    return json(method === "POST" ? 201 : 200, value);
  } catch (error) {
    if (error instanceof Refusal) return json(error.status, { code: error.message, fields: error.fields });
    console.error("The demo could not answer", method, address, error);
    return json(500, { code: "UNEXPECTED", fields: [] });
  }
}
