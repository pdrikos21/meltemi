/**
 * What many passengers do at the same time, for k6. scripts/load-test.mjs starts it and writes the report.
 *
 * Three parts, one after the other: people who only look around, people who book from the seat map to the ticket,
 * and everybody pressing the same seat at once. A short run before them wakes the servers up and counts nowhere.
 */
import { check, sleep } from "k6";
import exec from "k6/execution";
import http from "k6/http";
import { Counter } from "k6/metrics";

const API = __ENV.API;
const PEOPLE = 200;
const PASSWORD = "password1";
/** The day after so many days */
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
/** Three days of these cities have enough seats, so nobody finds a full flight */
const DAYS = [day(5), day(6), day(7)];
const CITIES = ["SKG", "HER", "CHQ", "RHO", "JTR", "JMK", "CFU", "KGS", "ZTH", "FCO", "CDG", "LHR"];

const tickets = new Counter("tickets");
/** Two people wanted one seat, and one of them heard 409. That is right, and not a mistake */
const conflicts = new Counter("expected_conflicts");
const unexpected = new Counter("unexpected_answers");
const winners = new Counter("winners_of_one_seat");
const doubled = new Counter("second_ticket_for_one_request");

const part = (name, seconds, start, vus) => ({
  executor: "constant-vus",
  exec: name,
  vus,
  startTime: `${start}s`,
  duration: `${seconds}s`,
  gracefulStop: "15s",
});

export const options = {
  setupTimeout: "5m",
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
  scenarios: {
    warmLook: part("look", 20, 0, 30),
    warmBuy: part("buy", 20, 0, 20),
    look: part("look", 40, 36, 100),
    buy: part("buy", 60, 92, 60),
    oneSeat: {
      executor: "per-vu-iterations",
      exec: "oneSeat",
      vus: PEOPLE,
      iterations: 1,
      startTime: "168s",
      maxDuration: "60s",
    },
  },
  thresholds: {
    // The speed belongs to the computer, but these three do not
    unexpected_answers: ["count==0"],
    winners_of_one_seat: ["count==1"],
    second_ticket_for_one_request: ["count==0"],
    // k6 reports a part of the numbers only when a rule asks for it
    ...Object.fromEntries(
      ["look", "buy", "oneSeat"].flatMap((name) => [
        [`http_req_duration{scenario:${name}}`, ["max>=0"]],
        [`http_reqs{scenario:${name}}`, ["count>=0"]],
        [`expected_conflicts{scenario:${name}}`, ["count>=0"]],
      ]),
    ),
  },
};

const anyOf = (list) => list[Math.floor(Math.random() * list.length)];
const cookiesOf = (jar) =>
  Object.fromEntries(Object.entries(jar.cookiesForURL(API)).map(([name, values]) => [name, values[0]]));

function newKey() {
  const digits = () => Math.floor(Math.random() * 65536).toString(16).padStart(4, "0");
  return `${digits()}${digits()}-${digits()}-4${digits().slice(1)}-a${digits().slice(1)}-${digits()}${digits()}${digits()}`;
}

/** What the browser would send: the cookies, the token against foreign forms and the key of the request. */
const paramsOf = (jar, name, key) => ({
  jar,
  tags: { name },
  headers: {
    "Content-Type": "application/json",
    "X-XSRF-TOKEN": cookiesOf(jar)["XSRF-TOKEN"] || "",
    ...(key && { "Idempotency-Key": key }),
  },
});

/** Creates the accounts and signs everybody in, so the parts measure only what they are about. */
export function setup() {
  const people = Array.from({ length: PEOPLE }, (_, i) => ({ jar: new http.CookieJar(), name: `load${i + 1}`, number: i + 1 }));
  const all = (requestOf) => {
    for (let i = 0; i < people.length; i += 20) {
      for (const answer of http.batch(people.slice(i, i + 20).map(requestOf))) {
        if (answer.status >= 300) throw new Error(`The preparation failed: ${answer.status} ${answer.body}`);
      }
    }
  };
  const post = (path, body) => (one) => ({
    method: "POST",
    url: `${API}${path}`,
    body: JSON.stringify(body(one)),
    params: paramsOf(one.jar, path),
  });
  const get = (path) => ({ jar }) => ({ method: "GET", url: `${API}${path}`, params: { jar } });
  // Any answer brings the first token
  all(get("/status"));
  all(
    post("/auth/register", ({ name, number }) => ({
      email: `${name}@example.com`,
      username: name,
      fullName: "Load Test",
      passport: `LT${String(number).padStart(7, "0")}`,
      password: PASSWORD,
    })),
  );
  all(post("/auth/login", ({ name }) => ({ login: name, password: PASSWORD })));
  // The session has a token of its own
  all(get("/auth/me"));

  const guest = { jar: people[0].jar };
  const flights = CITIES.flatMap((city) => DAYS.map((date) => ({ city, date }))).flatMap(({ city, date }) =>
    http.get(`${API}/flights?from=ATH&to=${city}&date=${date}`, guest).json().map(({ code }) => code),
  );
  if (flights.length < 20) throw new Error(`There are only ${flights.length} sample flights`);
  // Nobody else books on the last one, so its first seat is still free when everybody wants it
  const crowded = flights.pop();
  const [{ number }] = http.get(`${API}/flights/${crowded}/seats`, guest).json("seats");
  return { sessions: people.map(({ jar }) => cookiesOf(jar)), flights, crowded: { flight: crowded, seat: number } };
}

let jar;
let told = 0;
/** Every virtual person goes on with the session of one account. */
function signedIn({ sessions }) {
  if (!jar) {
    jar = new http.CookieJar();
    const session = sessions[(exec.vu.idInTest - 1) % sessions.length];
    for (const [name, value] of Object.entries(session)) jar.set(API, name, value, { path: "/" });
  }
  return jar;
}

/** Counts what nobody expected. A 409 is a real answer when two people want the same thing. */
function good(answer, ...allowed) {
  if (answer.status === 409 && allowed.includes(409)) conflicts.add(1);
  const right = check(answer, { "an expected answer": ({ status }) => allowed.includes(status) });
  if (!right) {
    unexpected.add(1);
    // A few of them are enough to find the reason
    if (told++ < 2) console.error(`${answer.request.method} ${answer.request.url}: ${answer.status} ${answer.body}`);
  }
  return right && answer.status !== 409;
}

const pause = (from, to) => sleep(from + Math.random() * (to - from));

export function look(data) {
  const mine = signedIn(data);
  const city = anyOf(CITIES);
  good(http.get(`${API}/flights/days?from=ATH&to=${city}&start=${DAYS[0]}&days=5`, paramsOf(mine, "days")), 200);
  good(http.get(`${API}/flights?from=ATH&to=${city}&date=${anyOf(DAYS)}`, paramsOf(mine, "search")), 200);
  pause(0.1, 0.4);
  good(http.get(`${API}/flights/${anyOf(data.flights)}/seats`, paramsOf(mine, "seats")), 200);
  pause(0.1, 0.4);
}

export function buy(data) {
  const mine = signedIn(data);
  const flight = anyOf(data.flights);
  const map = http.get(`${API}/flights/${flight}/seats`, paramsOf(mine, "seats"));
  if (!good(map, 200)) return;
  // Everybody likes the same part of the cabin, so some of them press the same seat
  const free = map.json("seats").filter(({ status }) => status === "FREE").slice(0, 10);
  if (free.length === 0) return;
  const seat = anyOf(free).number;
  const hold = http.post(`${API}/flights/${flight}/holds`, JSON.stringify({ seat }), paramsOf(mine, "hold", newKey()));
  if (!good(hold, 201, 409)) return;
  const holdId = hold.json("holdId");
  pause(0.2, 1);
  const payment = http.post(
    `${API}/payments`,
    JSON.stringify({ holdIds: [holdId], cardNumber: "4242424242424242" }),
    paramsOf(mine, "pay"),
  );
  if (!good(payment, 201)) return;
  const passenger = { fullName: "Load Test", passport: "LT0000001" };
  const booking = JSON.stringify({ paymentId: payment.json("paymentId"), tickets: [{ holdId, passenger }] });
  const key = newKey();
  const first = http.post(`${API}/bookings`, booking, paramsOf(mine, "confirm", key));
  if (!good(first, 201)) return;
  tickets.add(1);
  if (Math.random() < 0.1) {
    // As if the answer got lost: the same request again must give the same ticket
    const again = http.post(`${API}/bookings`, booking, paramsOf(mine, "confirm", key));
    if (good(again, 201) && again.json("0.code") !== first.json("0.code")) doubled.add(1);
  }
  pause(0.2, 1);
}

export function oneSeat(data) {
  const mine = signedIn(data);
  const { flight, seat } = data.crowded;
  const hold = http.post(`${API}/flights/${flight}/holds`, JSON.stringify({ seat }), paramsOf(mine, "one seat", newKey()));
  if (good(hold, 201, 409)) winners.add(1);
}

/** Only numbers, for the program that writes the report. */
export function handleSummary({ metrics, setup_data: data }) {
  const count = (name) => metrics[name]?.values?.count ?? 0;
  const parts = {};
  for (const name of ["look", "buy", "oneSeat"]) {
    const times = metrics[`http_req_duration{scenario:${name}}`]?.values ?? {};
    parts[name] = {
      requests: count(`http_reqs{scenario:${name}}`),
      conflicts: count(`expected_conflicts{scenario:${name}}`),
      half: times.med,
      most95: times["p(95)"],
      most99: times["p(99)"],
      longest: times.max,
    };
  }
  return {
    stdout: JSON.stringify({
      parts,
      flights: data.flights.length,
      tickets: count("tickets"),
      unexpected: count("unexpected_answers"),
      winners: count("winners_of_one_seat"),
      doubled: count("second_ticket_for_one_request"),
    }),
  };
}
