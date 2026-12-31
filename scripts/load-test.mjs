/**
 * Measures how fast Meltemi answers when many people use it, and checks that no seat was sold twice meanwhile.
 *
 * It starts two instances of the API behind Nginx in a Docker project of its own, lets k6 play the passengers of
 * load/booking.js and compares every ticket with the seats afterwards. k6 comes as a Docker image too. Run it with:
 *
 *   node scripts/load-test.mjs
 *   node scripts/load-test.mjs --grafana    shows the graphs meanwhile, at http://localhost:3301
 *
 * It writes docs/load-test.md and ends with an error when one answer was unexpected or one seat has two tickets.
 */
import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { root, say, stackOf } from "./stack.mjs";

const PORT = 8089;
const API = `http://127.0.0.1:${PORT}/api/v1`;
const K6 = "grafana/k6:2.4.0";
const PEOPLE = 200;
const SECONDS = { look: 40, buy: 60 };
const GRAFANA = process.argv.includes("--grafana") ? "http://localhost:3301" : undefined;
const stack = stackOf("meltemi-load", PORT, {
  // Ports of its own, because the normal project may show its graphs at the same time
  ...(GRAFANA && { COMPOSE_PROFILES: "monitoring", GRAFANA_PORT: "3301", PROMETHEUS_PORT: "9091" }),
});

/** Runs k6 in the network of the containers, so the numbers do not contain the way from Windows into Docker. */
function k6() {
  return new Promise((resolve, reject) => {
    const args = ["run", "--rm", "--network", stack.network, "-v", `${path.join(root, "load")}:/load:ro`];
    const child = spawn("docker", [...args, "-e", "API=http://web/api/v1", K6, "run", "--quiet", "/load/booking.js"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let text = "";
    let complaints = "";
    child.stdout.on("data", (part) => (text += part));
    child.stderr.on("data", (part) => {
      complaints += part;
      process.stderr.write(part);
    });
    child.on("error", reject).on("close", (code) => {
      // The summary is the last line, also when a rule was broken
      const line = text.split("\n").findLast((one) => one.startsWith("{"));
      // Which requests had an unexpected answer. A few of them are enough to find the reason
      const wrong = [...complaints.matchAll(/level=error msg="((?:[^"\\]|\\.)*)"/g)].map(([, message]) => message);
      if (line) resolve({ code, wrong: [...new Set(wrong)].slice(0, 10), ...JSON.parse(line) });
      else reject(new Error(`k6 ended with code ${code} and without a summary\n${text}`));
    });
  });
}

/** A small browser: cookies and the token against foreign forms. */
async function ask(cookies, method, route, body) {
  const response = await fetch(API + route, {
    method,
    headers: {
      Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": cookies.get("XSRF-TOKEN") ?? "",
    },
    body: body && JSON.stringify(body),
  });
  for (const cookie of response.headers.getSetCookie()) {
    const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie);
    if (value) cookies.set(name, value);
    else cookies.delete(name);
  }
  if (!response.ok) throw new Error(`${method} ${route}: ${response.status} ${await response.text()}`);
  return response.status === 204 ? undefined : response.json();
}

/** Compares the tickets of everybody with the seats of the flights. */
async function audit() {
  const problems = [];
  const owners = new Map();
  const seen = new Map();
  let anybody;
  for (let i = 1; i <= PEOPLE; i++) {
    const cookies = new Map();
    await ask(cookies, "GET", "/status");
    await ask(cookies, "POST", "/auth/login", { login: `load${i}`, password: "password1" });
    anybody = cookies;
    for (const { code, flightCode, seat } of await ask(cookies, "GET", "/bookings?sort=newest")) {
      const place = `${flightCode} ${seat}`;
      if (owners.has(place)) problems.push(`Seat ${place} has two tickets, ${owners.get(place)} and ${code}`);
      owners.set(place, code);
      if (!seen.has(flightCode)) seen.set(flightCode, new Set());
      seen.get(flightCode).add(seat);
    }
  }
  for (const [flight, sold] of seen) {
    const { seats } = await ask(anybody, "GET", `/flights/${flight}/seats`);
    const booked = seats.filter(({ status }) => status === "BOOKED").map(({ number }) => number);
    if (booked.length !== sold.size || !booked.every((seat) => sold.has(seat))) {
      problems.push(`The sold seats of ${flight} are not the seats of its tickets`);
    }
  }
  return { problems, saved: owners.size };
}

const whole = (number) => Math.round(number ?? 0).toLocaleString("en-GB");

async function report(result, { problems, saved }) {
  const memory = Math.round(os.totalmem() / 2 ** 30);
  const { look, buy, oneSeat } = result.parts;
  const docker = await stack.docker("info", "--format", "{{.NCPU}} processors, {{.MemTotal}}");
  const [processors, bytes] = docker.split(", ");
  const row = (name, part, seconds) =>
    `| ${name} | ${whole(part.requests)} | ${seconds ? whole(part.requests / seconds) : "at once"} | ${whole(part.half)} ms | ${whole(part.most95)} ms | ${whole(part.most99)} ms | ${whole(part.longest)} ms | ${whole(part.conflicts)} |`;
  const compose = await readFile(path.join(root, "docker-compose.yml"), "utf8");
  const limit = /mem_limit: (\d+)m/.exec(compose)?.[1];
  return `# Load test

Written by \`node scripts/load-test.mjs\` on ${new Date().toISOString().slice(0, 10)}, with ${K6}.

- **Computer:** ${os.cpus()[0].model.trim()}, ${memory} GB of memory, ${os.type()}. Docker may use ${processors} and ${Math.round(Number(bytes) / 2 ** 30)} GB
- **Meltemi:** two instances of the API with at most ${limit} MB each, behind Nginx, with one MongoDB, Redis and RabbitMQ
- **Data:** the sample flights of two weeks and ${PEOPLE} passengers. They book on ${result.flights} flights of three days
- k6 and all the servers share this one computer, so a real deployment would give other numbers

| What people do | Requests | Each second | Half within | 95 of 100 within | 99 of 100 within | Longest | Expected 409 |
| --- | --- | --- | --- | --- | --- | --- | --- |
${row(`100 people look at days, flights and seats for ${SECONDS.look} seconds`, look, SECONDS.look)}
${row(`60 people book from the seat map to the ticket for ${SECONDS.buy} seconds`, buy, SECONDS.buy)}
${row(`${PEOPLE} people press the same seat at once`, oneSeat)}

A 409 is the right answer when somebody else was faster, so it is counted apart from the mistakes.
People pause between their steps, as in front of a real screen. Before the measurement, a short run wakes the servers up.

| Checked | Result |
| --- | --- |
| Unexpected answers | ${whole(result.unexpected)} |
| People who got the one seat | ${whole(result.winners)} of ${PEOPLE} |
| Confirmations that were repeated and gave a second ticket | ${whole(result.doubled)} |
| Tickets that people saw, also in the short run before | ${whole(result.tickets)} |
| Tickets in the database | ${whole(saved)} |
| Seats with two tickets, or without the right one | ${whole(problems.length)} |

**${problems.length === 0 && result.code === 0 ? "No seat was sold twice, and every answer was an expected one." : "Something was wrong:"}**
${[...problems, ...result.wrong].slice(0, 50).map((problem) => `\n- ${problem}`).join("")}`.trimEnd() + "\n";
}

let code = 1;
try {
  await stack.start(2);
  if (GRAFANA) say(`The graphs are at ${GRAFANA}`);
  say("k6 plays the passengers, for about four minutes");
  const result = await k6();
  say("Comparing every ticket with its seat");
  const checked = await audit();
  if (checked.saved !== result.tickets) {
    checked.problems.push(`People saw ${result.tickets} tickets, but ${checked.saved} are saved`);
  }
  const text = await report(result, checked);
  await writeFile(path.join(root, "docs", "load-test.md"), text);
  console.log(`\n${text}`);
  code = checked.problems.length === 0 && result.code === 0 ? 0 : 1;
  if (code !== 0) console.error(await stack.logs());
  if (GRAFANA) {
    const keyboard = createInterface({ input: process.stdin, output: process.stdout });
    await keyboard.question(`Look at ${GRAFANA} as long as you want, and then press Enter to remove everything. `);
    keyboard.close();
  }
} catch (error) {
  console.error(error.stderr || error.message);
  console.error(await stack.logs());
} finally {
  await stack.remove();
}
process.exit(code);
