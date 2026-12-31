import { beforeEach, expect, test } from "vitest";
import type { Booking, Checkout, Destination, Flight, SeatMap, Simulation } from "../api";
import { STAGES } from "../api";
import { AIRPORTS, HUB, NETWORK } from "./cities";
import { DAY, HOUR, localText, MINUTE, momentOf, REAL_TIME } from "./clock";
import { crowdMoves } from "./crowd";
import { boardOf, type Flight as DemoFlight, sampleFlights, stageAt, usualDelay, usualGate } from "./flights";
import { ADMINISTRATOR, firstState, PASSENGER, PASSWORD } from "./people";
import { answer, type Session } from "./server";
import { Simulations } from "./simulation";
import { memoryStore, type Store } from "./state";

/** The rules of the real Meltemi. The demo is a copy, and these tests notice when only one of the two changes. */
const java = import.meta.glob<string>("../../../backend/src/main/java/**/flights/{Airport,FlightSetup}.java", {
  eager: true,
  query: "?raw",
  import: "default",
});
const source = (name: string) => Object.entries(java).find(([file]) => file.endsWith(`/${name}.java`))?.[1] ?? "";

/** 10:00 in Athens, on a Tuesday */
const NOW = Date.parse("2027-01-12T08:00:00Z");
let clock = NOW;
let store: Store;
const simulations = new Simulations();

function visitor() {
  let person: string | null = null;
  const session: Session = {
    get: () => person,
    set: (id) => {
      person = id;
    },
  };
  return async <T>(method: string, path: string, body?: object, key: string = crypto.randomUUID()) => {
    const init = { method, body: body && JSON.stringify(body), headers: { "Idempotency-Key": key } };
    const response = await answer({ store, session, simulations, pace: 0, clock: () => clock }, path, init);
    return { status: response.status, body: (response.status === 204 ? null : await response.json()) as T };
  };
}
type Visitor = ReturnType<typeof visitor>;

const passenger = { fullName: "Nikos Makris", passport: "XY7654321" };

async function newPassenger(name: string): Promise<Visitor> {
  const ask = visitor();
  const account = { email: `${name}@example.com`, username: name, fullName: name, password: "olive-tree-7" };
  await ask("POST", "/auth/register", { ...account, passport: `AB${String(name.length).repeat(7)}` });
  expect((await ask("POST", "/auth/login", { login: name, password: "olive-tree-7" })).status).toBe(201);
  return ask;
}

const enter = async (login: string) => {
  const ask = visitor();
  await ask("POST", "/auth/login", { login, password: PASSWORD });
  return ask;
};

const search = async (ask: Visitor, date = "2027-01-14") =>
  (await ask<Flight[]>("GET", `/flights?from=ATH&to=LHR&date=${date}`)).body[0] as Flight;
const freeSeat = async (ask: Visitor, code: string) =>
  (await ask<SeatMap>("GET", `/flights/${code}/seats`)).body.seats.find(({ status }) => status === "FREE")?.number ?? "";

async function buy(ask: Visitor, code: string, seat: string, key?: string) {
  const { holdId } = (await ask<{ holdId: string }>("POST", `/flights/${code}/holds`, { seat })).body;
  const { paymentId } = (
    await ask<{ paymentId: string }>("POST", "/payments", { holdIds: [holdId], cardNumber: "4242 4242 4242 4242" })
  ).body;
  const trip = { paymentId, tickets: [{ holdId, passenger }] };
  return { trip, ...(await ask<Booking[]>("POST", "/bookings", trip, key)) };
}

beforeEach(async () => {
  clock = NOW;
  store = memoryStore(await firstState(NOW));
});

test("the airports and the timetable are the ones of the API", () => {
  const airports = [...source("Airport").matchAll(/^ {4}([A-Z]{3})\("([^"]+)", Area\.(\w+), "([^"]+)", (-?[\d.]+), (-?[\d.]+)\)/gm)];
  expect(airports).toHaveLength(64);
  expect(AIRPORTS).toEqual(
    airports.map(([, code, city, area, timeZone, latitude, longitude]) => ({
      code,
      city,
      area,
      timeZone,
      latitude: Number(latitude),
      longitude: Number(longitude),
    })),
  );
  const routes = [...source("FlightSetup").matchAll(/new Route\(Airport\.(\w+), "([^"]+)", "([^"]+)", (\d+), ([\d_]+)\)/g)];
  expect(routes).toHaveLength(63);
  expect(NETWORK).toEqual(
    routes.map(([, city, out, back, minutes, cents]) => ({
      city,
      out,
      back,
      durationMinutes: Number(minutes),
      priceCents: Number(cents?.replace("_", "")),
    })),
  );
});

test("the delays and the gates are the ones of the API", () => {
  // These numbers come from Punctuality.java and Gates.java
  const delays = Array.from({ length: 10_000 }, (_, i) => usualDelay(`AT2708${String(i).padStart(4, "0")}`));
  expect(delays.filter((delay) => delay > 0)).toHaveLength(1_706);
  expect(delays.reduce((sum, delay) => sum + delay, 0)).toBe(72_865);
  expect(usualDelay("PA27010315")).toBe(75);
  expect(["SKG", "DBV", "CAI", "MEL"].map((city) => usualGate(HUB, city))).toEqual(["B1", "B34", "A1", "A29"]);
  expect(["SKG", "LHR", "JFK", "MEL"].map((city) => usualGate(city, HUB))).toEqual(["8", "3", "5", "10"]);
});

test("every city has a flight there and back on every day, and no two of them share a code", () => {
  const flights = sampleFlights(NOW);
  expect(flights).toHaveLength(63 * 2 * 17);
  expect(new Set(flights.map(({ code }) => code)).size).toBe(flights.length);
});

test("a flight goes through every stage in order", () => {
  for (const flight of sampleFlights(NOW).slice(600, 680)) {
    const seen = new Set<string>();
    const end = flight.departureAt + (flight.durationMinutes + 120) * MINUTE;
    for (let now = flight.departureAt - DAY - HOUR; now < end; now += MINUTE / 2) seen.add(stageAt(flight, now));
    expect([...seen]).toEqual([...STAGES]);
  }
});

test("local times follow the clocks of the city, also on the night when they change", () => {
  expect(momentOf("2027-01-12T10:00", "Europe/Athens")).toBe(NOW);
  expect(localText(NOW, "America/New_York")).toBe("2027-01-12T03:00:00");
  // The clocks of Athens go forward at 03:00 on 28 March 2027
  expect(momentOf("2027-03-28T02:30", "Europe/Athens")).toBe(Date.parse("2027-03-28T00:30:00Z"));
  expect(momentOf("2027-03-28T05:00", "Europe/Athens")).toBe(Date.parse("2027-03-28T02:00:00Z"));
});

test("a visitor finds a map with aircraft and full boards at once", async () => {
  const ask = visitor();
  expect((await ask<object[]>("GET", "/flights/airborne")).body.length).toBeGreaterThan(5);
  expect((await ask<object[]>("GET", "/airports/ATH/departures")).body.length).toBeGreaterThan(20);
  expect((await ask<object[]>("GET", "/airports/ATH/arrivals")).body.length).toBeGreaterThan(20);
  expect((await ask<Destination[]>("GET", "/destinations?from=ATH")).body).toHaveLength(63);
  expect((await ask("GET", "/holds")).status).toBe(401);
  expect((await ask("GET", "/admin/reports")).status).toBe(401);
});

test("Maria has two trips, and the check-in of one of them is open", async () => {
  const ask = await enter(PASSENGER);
  const { body } = await ask<Booking[]>("GET", "/bookings");
  expect(body.map(({ destination, canCheckIn }) => [destination, canCheckIn]).toSorted()).toEqual([
    ["JFK", false],
    ["LHR", true],
  ]);
  const soon = body.find(({ canCheckIn }) => canCheckIn);
  expect((await ask<Booking>("POST", `/bookings/${soon?.code}/check-in`)).body.checkedIn).toBe(true);
});

test("of two passengers only one gets the seat, and it stays free for nobody else", async () => {
  const [nikos, anna] = [await newPassenger("nikos"), await newPassenger("anna")];
  const { code } = await search(nikos);
  const seat = await freeSeat(nikos, code);
  const answers = await Promise.all([nikos, anna].map((ask) => ask("POST", `/flights/${code}/holds`, { seat })));
  expect(answers.map(({ status }) => status).toSorted()).toEqual([201, 409]);
  expect(answers.find(({ status }) => status === 409)?.body).toEqual({ code: "SEAT_UNAVAILABLE", fields: ["seat"] });
});

test("a repeated confirmation gets the same ticket, and a cancelled one gives its seat back once", async () => {
  const ask = await newPassenger("nikos");
  const { code, availableSeats } = await search(ask);
  const seat = await freeSeat(ask, code);
  const first = await buy(ask, code, seat, "one-key");
  expect(first.status).toBe(201);
  expect(first.body[0]).toMatchObject({ seat, passenger: "Nikos Makris", passportEnding: "321", status: "CONFIRMED" });
  const again = await ask<Booking[]>("POST", "/bookings", first.trip, "one-key");
  expect(again.body).toEqual(first.body);
  expect((await search(ask)).availableSeats).toBe(availableSeats - 1);

  const cancel = `/bookings/${first.body[0]?.code}/cancel`;
  expect((await ask<Booking>("POST", cancel, undefined, "a")).body.status).toBe("CANCELLED");
  expect((await ask("POST", cancel, undefined, "a")).status).toBe(201);
  expect((await ask("POST", cancel, undefined, "b")).body).toEqual({ code: "ALREADY_CANCELLED", fields: [] });
  expect((await search(ask)).availableSeats).toBe(availableSeats);
  expect((await store.read()).payments.at(-1)).toMatchObject({ status: "REFUNDED" });
});

test("a refused request changes nothing, and a hold ends after ten minutes", async () => {
  const ask = await newPassenger("nikos");
  const { code } = await search(ask);
  const seat = await freeSeat(ask, code);
  const { holdId } = (await ask<{ holdId: string }>("POST", `/flights/${code}/holds`, { seat })).body;
  const before = await store.read();
  const declined = { holdIds: [holdId], cardNumber: "4000000000000002" };
  expect(await ask("POST", "/payments", declined)).toMatchObject({ status: 402, body: { code: "CARD_DECLINED" } });
  expect(await store.read()).toEqual(before);
  expect((await ask<Checkout>("GET", "/holds")).body.flights).toHaveLength(1);

  clock += 10 * MINUTE;
  expect((await ask<Checkout>("GET", "/holds")).body.flights).toHaveLength(0);
  const late = { holdIds: [holdId], cardNumber: "4242424242424242" };
  expect(await ask("POST", "/payments", late)).toMatchObject({ status: 409, body: { code: "HOLD_ENDED" } });
  expect(await freeSeat(ask, code)).toBe(seat);
});

test("nobody holds more than four seats of a flight", async () => {
  const ask = await newPassenger("nikos");
  const { code } = await search(ask);
  const statuses = [];
  for (let i = 0; i < 5; i++) {
    statuses.push((await ask("POST", `/flights/${code}/holds`, { seat: await freeSeat(ask, code) })).status);
  }
  expect(statuses).toEqual([201, 201, 201, 201, 409]);
});

test("an administrator delays a flight, and a ticket passes the gate once", async () => {
  const [maria, admin] = [await enter(PASSENGER), await enter(ADMINISTRATOR)];
  const ticket = (await maria<Booking[]>("GET", "/bookings")).body.find(({ canCheckIn }) => canCheckIn) as Booking;
  const gate = `/admin/flights/${ticket.flightCode}`;
  const scan = async (scanId: string, flight = gate) =>
    (await admin<{ result: string }>("POST", `${flight}/boarding`, { ticket: ticket.boardingToken, scanId })).body.result;
  expect(await scan("1")).toBe("NOT_CHECKED_IN");
  await maria("POST", `/bookings/${ticket.code}/check-in`);
  expect(await scan("1")).toBe("BOARDING_NOT_OPEN");

  await admin("PUT", `${gate}/operations`, { delayMinutes: 45, gate: "A7" });
  clock = momentOf(ticket.departure, "Europe/Athens") + 10 * MINUTE;
  const status = await maria<{ flight: object }>("GET", `/flights/${ticket.flightCode}/status`);
  expect(status.body.flight).toMatchObject({ stage: "BOARDING", delayMinutes: 45, gate: "A7" });
  expect([await scan("1"), await scan("1"), await scan("2")]).toEqual(["BOARDED", "BOARDED", "ALREADY_BOARDED"]);
  const list = await admin<{ seat: string; boarded: boolean }[]>("GET", `${gate}/passengers`);
  expect(list.body.find(({ seat }) => seat === ticket.seat)?.boarded).toBe(true);
  expect((await maria("GET", `${gate}/passengers`)).status).toBe(403);
});

test("only an empty flight gets another price or leaves the timetable", async () => {
  const admin = await enter(ADMINISTRATOR);
  const flights = (await admin<Flight[]>("GET", "/admin/flights")).body;
  const full = flights.find(({ bookedSeats }) => bookedSeats > 0);
  const empty = flights.find(({ bookedSeats }) => bookedSeats === 0);
  const change = (code = "") => admin<Flight>("PATCH", `/admin/flights/${code}/price`, { priceCents: 1_234 });
  expect(await change(full?.code)).toMatchObject({ status: 409, body: { code: "SEATS_TAKEN" } });
  expect((await change(empty?.code)).body.priceCents).toBe(1_234);
  expect((await admin("DELETE", `/admin/flights/${empty?.code}`)).status).toBe(204);
  expect((await admin<Flight[]>("GET", "/admin/flights")).body).toHaveLength(flights.length - 1);

  const own = { origin: "ATH", destination: "ZTH", departure: "2027-01-20T21:30", durationMinutes: 55, priceCents: 4_000 };
  expect((await admin<Flight>("POST", "/admin/flights", own)).body).toMatchObject({ code: "AZ27012021", availableSeats: 220 });
  expect((await admin("POST", "/admin/flights", own)).body).toMatchObject({ code: "FLIGHT_CODE_TAKEN" });
});

test("the report adds up, also after a refund", async () => {
  const [ask, admin] = [await newPassenger("nikos"), await enter(ADMINISTRATOR)];
  type Sales = { sold: { count: number; cents: number }; refunded: { count: number; cents: number } };
  const read = async () => (await admin<Sales>("GET", "/admin/reports")).body;
  const before = await read();
  const { code, priceCents } = await search(ask);
  const { body } = await buy(ask, code, await freeSeat(ask, code));
  expect((await read()).sold).toEqual({ count: before.sold.count + 1, cents: before.sold.cents + priceCents });
  await ask("POST", `/bookings/${body[0]?.code}/cancel`);
  expect(await read()).toMatchObject({
    sold: { count: before.sold.count + 1, cents: before.sold.cents + priceCents },
    refunded: { count: 1, cents: priceCents },
  });
});

test("a closed account opens again once, with its code", async () => {
  const maria = await enter(PASSENGER);
  expect((await maria("POST", "/accounts/me/deactivate", { password: "wrong" })).body).toMatchObject({ code: "WRONG_PASSWORD" });
  const { code } = (await maria<{ code: string }>("POST", "/accounts/me/deactivate", { password: PASSWORD })).body;
  expect((await maria("GET", "/auth/me")).status).toBe(401);
  const open = () => maria("POST", "/accounts/reactivate", { passport: "AB1234567", code });
  expect([(await open()).status, (await open()).status]).toEqual([204, 401]);
  expect(JSON.stringify(await store.read())).not.toContain(PASSWORD);
});

test("time passes sixty times as fast, but never more than a week ahead", async () => {
  const admin = await enter(ADMINISTRATOR);
  await admin("PUT", "/admin/world", { speed: 60 });
  clock += HOUR;
  const { body } = await admin<{ now: string; speed: number }>("GET", "/world");
  expect(body).toMatchObject({ now: new Date(NOW + 60 * HOUR).toISOString(), speed: 60 });
  clock += 30 * DAY;
  expect((await admin("GET", "/world")).body).toMatchObject({ now: new Date(clock + 7 * DAY).toISOString(), speed: 1 });
  await admin("DELETE", "/admin/world");
  expect((await store.read()).world).toEqual(REAL_TIME);
});

test("the crowd takes seats that are free and nothing else", async () => {
  const flight = sampleFlights(NOW).find(({ crowd, departureAt }) => crowd > 50 && departureAt > NOW + DAY) as DemoFlight;
  const state = await store.read();
  const now = { real: NOW, world: NOW };
  for (let i = 0; i < 200; i++) {
    now.real += 6_000;
    crowdMoves(state, now, flight.code, (i * 0.37) % 1);
  }
  const kinds = Object.values(state.touched[flight.code]?.seats ?? {}).map((seat) => seat.state);
  expect(kinds.filter((kind) => kind === "BOOKED").length).toBeGreaterThan(20);
  expect(kinds.filter((kind) => kind === "HELD").length).toBeLessThanOrEqual(1);
});

test("a board shows the next half day in order", () => {
  const board = boardOf(sampleFlights(NOW), HUB, "departures", NOW);
  const departures = board.map(({ departure }) => departure);
  expect(departures).toEqual(departures.toSorted());
  expect(departures.at(-1)?.slice(0, 13)).toBe("2027-01-12T21");
});

test.each(["ONE_SEAT", "THOUSAND_BOOKINGS", "SOLD_OUT", "PAYMENT_OUTAGE", "AIRPORT_CLOSED"])(
  "the simulation %s keeps every promise",
  async (scenario) => {
    const ask = visitor();
    expect((await ask("POST", "/simulation", { scenario })).status).toBe(202);
    expect((await ask("POST", "/simulation", { scenario })).body).toMatchObject({ code: "SIMULATION_RUNNING" });
    let run: Simulation;
    do run = (await ask<Simulation>("GET", "/simulation")).body;
    while (run.state === "RUNNING");
    expect(run.state).toBe("DONE");
    expect(run.checks).toHaveLength(6);
    expect(run.checks.filter(({ ok }) => !ok)).toEqual([]);
  },
  30_000,
);
