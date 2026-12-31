/**
 * Stops the parts of Meltemi one after the other while passengers book, and then checks that nothing got lost.
 *
 * It starts two instances of the API behind Nginx in a Docker project of its own, with an empty database that it
 * removes at the end. The flights and bookings of the normal project stay as they are. Run it with:
 *
 *   node scripts/restart-check.mjs
 *
 * It writes what it measured to docs/restart-check.md and ends with an error when a single booking is wrong.
 */
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const PORT = 8089;
const API = `http://127.0.0.1:${PORT}/api/v1`;
const PROJECT = "meltemi-check";
const PASSENGERS = 60;
/** Every ticket gives up to two notifications, and the API shows the latest twenty */
const MOST_TICKETS = 9;
const LOAD_SECONDS = 90;
const THINKING_MS = 2_000;
/** How long somebody goes on asking before the answer counts as lost */
const PATIENCE_MS = 60_000;

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = promisify(execFile);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const any = (list) => list[Math.floor(Math.random() * list.length)];

/** Only the first file, so the services open no port that the normal project already uses. */
const compose = (...args) => docker("compose", "-p", PROJECT, "-f", "docker-compose.yml", ...args);

async function docker(...args) {
  const { stdout } = await run("docker", args, {
    cwd: root,
    env: { ...process.env, MELTEMI_PORT: String(PORT), MELTEMI_DEMO: "true", MELTEMI_REGISTRATIONS: "100000" },
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout.trim();
}

const container = (service, number = 1) => `${PROJECT}-${service}-${number}`;

/** What happens during the bookings, in seconds after their start. */
const EVENTS = [
  { at: 8, what: "Instance 1 of the API is killed", run: () => docker("kill", container("api", 1)) },
  { at: 22, what: "Instance 1 starts again", run: () => docker("start", container("api", 1)) },
  { at: 38, what: "MongoDB restarts", run: () => docker("restart", container("mongo")) },
  {
    at: 52,
    what: "Redis and RabbitMQ are killed",
    run: () => docker("kill", container("redis"), container("rabbitmq")),
  },
  {
    at: 66,
    what: "Redis and RabbitMQ start again",
    run: () => docker("start", container("redis"), container("rabbitmq")),
  },
  { at: 74, what: "Instance 2 of the API restarts politely", run: () => docker("restart", "-t", "40", container("api", 2)) },
];

const problems = [];
const counts = { requests: 0, repeated: 0, lostAnswers: 0, conflicts: 0 };
const waits = [];

/** A passenger with a browser: cookies, the token against foreign forms, and the patience of the web app. */
class Passenger {
  cookies = new Map();
  /** What this person has seen with own eyes: code to { flight, seat, cancelled } */
  tickets = new Map();

  constructor(number) {
    this.name = `check${number}`;
    this.passport = `CH${String(number).padStart(7, "0")}`;
  }

  async once(method, route, body, key) {
    counts.requests++;
    const response = await fetch(API + route, {
      method,
      headers: {
        Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; "),
        ...(method !== "GET" && {
          "Content-Type": "application/json",
          "X-XSRF-TOKEN": this.cookies.get("XSRF-TOKEN") ?? "",
        }),
        ...(key && { "Idempotency-Key": key }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie);
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    const text = await response.text();
    return { status: response.status, body: text && response.status < 500 ? JSON.parse(text) : text };
  }

  /** Repeats the same request until the API gives a real answer, like the web app does. */
  async ask(method, route, body, key) {
    const start = performance.now();
    for (let attempt = 0; ; attempt++) {
      let answer;
      try {
        answer = await this.once(method, route, body, key);
      } catch {
        answer = { status: 0, body: "no answer" };
      }
      if (answer.status > 0 && answer.status < 500) {
        if (answer.status === 409) counts.conflicts++;
        waits.push(performance.now() - start);
        return answer;
      }
      counts.lostAnswers++;
      if (performance.now() - start > PATIENCE_MS) {
        throw new Error(`${method} ${route} had no answer for ${PATIENCE_MS / 1000} seconds, the last was ${answer.status}`);
      }
      counts.repeated++;
      await sleep(200 + Math.random() * 300 * Math.min(attempt + 1, 4));
    }
  }

  async signIn() {
    // Any answer brings the first token
    await this.ask("GET", "/status");
    await this.ask("POST", "/auth/register", {
      email: `${this.name}@example.com`,
      username: this.name,
      fullName: "Restart Check",
      passport: this.passport,
      password: "password1",
    });
    const answer = await this.ask("POST", "/auth/login", { login: this.name, password: "password1" });
    if (answer.status !== 200) throw new Error(`${this.name} could not sign in: ${JSON.stringify(answer)}`);
    // The session has a token of its own
    await this.ask("GET", "/auth/me");
  }

  expect(answer, ...allowed) {
    if (allowed.includes(answer.status)) return true;
    problems.push(`${this.name} got an unexpected answer: ${answer.status} ${JSON.stringify(answer.body)}`);
    return false;
  }

  async buy(flight) {
    const map = await this.ask("GET", `/flights/${flight}/seats`);
    if (!this.expect(map, 200)) return;
    // Everybody wants to sit in front, so some of them press the same seat
    const free = map.body.seats.filter((seat) => seat.status === "FREE").slice(0, 12);
    if (free.length === 0) return;
    const seat = any(free).number;
    const hold = await this.ask("POST", `/flights/${flight}/holds`, { seat }, randomUUID());
    if (!this.expect(hold, 201, 409) || hold.status === 409) return;
    const holdId = hold.body.holdId;
    // People read and type between the steps, so whatever stops finds bookings at every step
    await sleep(Math.random() * THINKING_MS);
    const payment = await this.ask("POST", "/payments", { holdIds: [holdId], cardNumber: "4242424242424242" });
    if (!this.expect(payment, 201)) return;
    await sleep(Math.random() * THINKING_MS);
    const booking = await this.ask(
      "POST",
      "/bookings",
      {
        paymentId: payment.body.paymentId,
        tickets: [{ holdId, passenger: { fullName: "Restart Check", passport: this.passport } }],
      },
      randomUUID(),
    );
    if (!this.expect(booking, 201)) return;
    const { code } = booking.body[0];
    this.tickets.set(code, { flight, seat, cancelled: false });
    if (Math.random() < 0.25) {
      await sleep(Math.random() * THINKING_MS);
      const cancelled = await this.ask("POST", `/bookings/${code}/cancel`, undefined, randomUUID());
      if (this.expect(cancelled, 200)) this.tickets.get(code).cancelled = true;
    }
  }

  async travel(flights, until) {
    while (Date.now() < until && this.tickets.size < MOST_TICKETS) {
      await this.buy(any(flights));
      await sleep(5_000 + Math.random() * 7_000);
    }
  }
}

/** Compares what every passenger has seen with what the database knows. */
async function audit(passengers, flights, moment) {
  let tickets = 0;
  const sold = new Map(flights.map((flight) => [flight, new Set()]));
  for (const one of passengers) {
    const { body: history } = await one.ask("GET", "/bookings?sort=newest");
    const saved = new Map(history.map((booking) => [booking.code, booking]));
    for (const [code, seen] of one.tickets) {
      const booking = saved.get(code);
      tickets++;
      if (!booking) problems.push(`${moment}: the ticket ${code} is lost`);
      else if (booking.seat !== seen.seat || (booking.status === "CANCELLED") !== seen.cancelled) {
        problems.push(`${moment}: the ticket ${code} is not what ${one.name} saw`);
      }
    }
    for (const booking of history) {
      if (!one.tickets.has(booking.code)) problems.push(`${moment}: nobody asked for the ticket ${booking.code}`);
      if (booking.status === "CANCELLED") continue;
      const seats = sold.get(booking.flightCode);
      if (seats.has(booking.seat)) problems.push(`${moment}: seat ${booking.seat} of ${booking.flightCode} was sold twice`);
      seats.add(booking.seat);
    }
  }
  let seats = 0;
  for (const flight of flights) {
    const { body: map } = await passengers[0].ask("GET", `/flights/${flight}/seats`);
    const booked = map.seats.filter((seat) => seat.status === "BOOKED").map((seat) => seat.number);
    seats += booked.length;
    const same = booked.length === sold.get(flight).size && booked.every((seat) => sold.get(flight).has(seat));
    if (!same) problems.push(`${moment}: the seats of ${flight} are not the seats of its tickets`);
  }
  return { tickets, seats };
}

/** One notification for every ticket and one more for every cancellation, never two about the same. */
async function auditNotifications(passengers) {
  const right = async (one) => {
    const { body } = await one.ask("GET", "/notifications");
    const told = body.map((news) => `${news.type} ${news.bookingCode}`).sort();
    const expected = [...one.tickets].flatMap(([code, { cancelled }]) =>
      cancelled ? [`BOOKING_CONFIRMED ${code}`, `BOOKING_CANCELLED ${code}`] : [`BOOKING_CONFIRMED ${code}`],
    );
    return { same: told.join() === expected.sort().join(), told: told.length, expected: expected.length };
  };
  let all = [];
  // RabbitMQ was away, so the last ones need a moment
  for (const end = Date.now() + 90_000; Date.now() < end; await sleep(2_000)) {
    all = await Promise.all(passengers.map(right));
    if (all.every((one) => one.same)) break;
  }
  all.forEach((one, i) => {
    if (!one.same) problems.push(`${passengers[i].name} has ${one.told} notifications instead of ${one.expected}`);
  });
  return all.reduce((sum, one) => sum + one.told, 0);
}

/** Two cities far enough in the future, so that nobody has to check in. */
async function findFlights(passenger) {
  const day = new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10);
  const flights = [];
  for (const to of ["SKG", "HER"]) {
    const { body } = await passenger.ask("GET", `/flights?from=ATH&to=${to}&date=${day}`);
    if (!Array.isArray(body) || body.length === 0) throw new Error(`There is no flight to ${to} on ${day}`);
    flights.push(body[0].code);
  }
  return flights;
}

async function healthy(...names) {
  for (const end = Date.now() + 180_000; Date.now() < end; await sleep(1_000)) {
    const states = await Promise.all(names.map((name) => docker("inspect", "-f", "{{.State.Health.Status}}", name)));
    if (states.every((state) => state === "healthy")) return;
  }
  throw new Error(`${names.join(", ")} did not become healthy`);
}

const say = (text) => console.log(`${new Date().toTimeString().slice(0, 8)} ${text}`);

async function check() {
  say("Building Meltemi and starting two instances. The first time takes some minutes");
  await compose("down", "--volumes");
  await compose("build", "--quiet");
  await compose("up", "--detach", "--wait", "--scale", "api=2");

  const passengers = Array.from({ length: PASSENGERS }, (_, i) => new Passenger(i + 1));
  await Promise.all(passengers.map((one) => one.signIn()));
  const flights = await findFlights(passengers[0]);
  const seen = new Set();
  for (let i = 0; i < 8; i++) seen.add((await passengers[0].ask("GET", "/status")).body.instance);
  if (seen.size !== 2) problems.push(`Nginx used ${seen.size} instances instead of 2`);
  say(`${PASSENGERS} passengers are signed in and book for ${LOAD_SECONDS} seconds`);

  Object.assign(counts, { requests: 0, repeated: 0, lostAnswers: 0, conflicts: 0 });
  waits.length = 0;
  const start = Date.now();
  const happenings = EVENTS.map(async ({ at, what, run: happen }) => {
    await sleep(at * 1_000);
    say(what);
    await happen();
  });
  const travels = passengers.map((one) => one.travel(flights, start + LOAD_SECONDS * 1_000));
  const ends = await Promise.allSettled([...happenings, ...travels]);
  for (const end of ends) if (end.status === "rejected") problems.push(String(end.reason?.message ?? end.reason));

  say("Waiting until everything is back, and comparing every ticket");
  await healthy(...[1, 2].map((n) => container("api", n)), ...["mongo", "redis", "rabbitmq"].map((s) => container(s)));
  const measured = { ...counts, waits: [...waits].sort((a, b) => a - b) };
  const { tickets, seats } = await audit(passengers, flights, "After the restarts");
  const notifications = await auditNotifications(passengers);

  say("Replacing the container of MongoDB with a new one");
  await compose("up", "--detach", "--force-recreate", "--no-deps", "--wait", "mongo");
  await audit(passengers, flights, "After the new container");
  return { ...measured, tickets, seats, notifications };
}

function report({ requests, repeated, lostAnswers, conflicts, waits: sorted, tickets, seats, notifications }) {
  const seconds = (share) => (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] / 1_000).toFixed(2);
  const memory = Math.round(os.totalmem() / 2 ** 30);
  return `# Restart check

Written by \`node scripts/restart-check.mjs\` on ${new Date().toISOString().slice(0, 10)}. Computer: ${os.cpus()[0].model.trim()}, ${memory} GB of memory, ${os.type()}.

${PASSENGERS} passengers booked and cancelled seats of two flights for ${LOAD_SECONDS} seconds, through Nginx and two instances of the API.
They repeated a request without an answer with the same \`Idempotency-Key\`, as the web app does.

| Second | What happened |
| --- | --- |
${EVENTS.map(({ at, what }) => `| ${at} | ${what} |`).join("\n")}

| Measured | Result |
| --- | --- |
| Tickets that the passengers got | ${tickets} |
| Seats that are sold at the end, after the cancellations | ${seats} |
| Notifications, one for each ticket and each cancellation | ${notifications} |
| Requests | ${requests} |
| Answers that got lost | ${lostAnswers} |
| Requests that were repeated | ${repeated} |
| Expected conflicts, two passengers and one seat | ${conflicts} |
| Time until a real answer, half of the requests | ${seconds(0.5)} s |
| Time until a real answer, 99 of 100 | ${seconds(0.99)} s |
| Longest time until a real answer | ${seconds(1)} s |

Afterwards every ticket was compared with the database, the seats and the notifications. Then the container of MongoDB was replaced with a new one, and everything was compared again.

**${problems.length === 0 ? "No ticket was lost, doubled or sold twice." : `${problems.length} problems were found:`}**
${problems.slice(0, 50).map((problem) => `\n- ${problem}`).join("")}`.trimEnd() + "\n";
}

let code = 1;
try {
  const result = report(await check());
  await writeFile(path.join(root, "docs", "restart-check.md"), result);
  console.log(`\n${result}`);
  code = problems.length === 0 ? 0 : 1;
} catch (error) {
  console.error(error.stderr || error.message);
  problems.slice(0, 20).forEach((problem) => console.error(problem));
  // What the instances said helps to find the reason
  const logs = await compose("logs", "--no-color", "--tail", "40", "api", "web").catch(() => "");
  console.error(logs);
} finally {
  say("Removing the containers and the database of this check");
  await compose("down", "--volumes").catch((error) => console.error(error.message));
}
process.exit(code);
