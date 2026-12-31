import { cabinOf } from "./cabin";
import { DAY, HOUR } from "./clock";
import { sampleFlights } from "./flights";
import { confirm, holdSeat, pay, takenBy } from "./sales";
import { seal } from "./server";
import { type Account, emptyState, type State } from "./state";

/** Everybody may use these two. They exist only inside of the browser of each visitor. */
export const PASSENGER = "maria";
export const ADMINISTRATOR = "admin@meltemi.example";
export const PASSWORD = "meltemi-2027";

/** Where Maria flies. The first one leaves within a day, so its check-in is open. */
const SOON = ["FCO", "LHR", "CDG", "BCN", "IST", "SKG", "HER"];
const LATER = "JFK";

/** What a visitor finds on the first day: two accounts, and two trips that Maria has already bought. */
export async function firstState(now = Date.now()): Promise<State> {
  const state = emptyState();
  const secret = await seal(PASSWORD, state.salt);
  const person = (id: string, other: Partial<Account>): Account => ({
    id,
    email: `${id}@meltemi.example`,
    username: null,
    fullName: "",
    passport: null,
    role: "PASSENGER",
    secret,
    mustChangePassword: false,
    reopenSecret: null,
    ...other,
  });
  state.accounts.push(
    person("maria", { username: PASSENGER, fullName: "Maria Papadaki", passport: "AB1234567" }),
    person("admin", { email: ADMINISTRATOR, fullName: "Meltemi Admin", role: "ADMIN" }),
  );

  const leaving = sampleFlights(now).filter(({ origin }) => origin === "ATH");
  const soon = SOON.map((city) =>
    leaving.find(
      ({ destination, departureAt }) =>
        destination === city && departureAt > now + 4 * HOUR && departureAt < now + 23 * HOUR,
    ),
  ).find((flight) => flight !== undefined);
  const later = leaving.find(
    ({ destination, departureAt }) => destination === LATER && departureAt > now + 9 * DAY,
  );
  for (const [flight, daysAgo] of [[later, 9] as const, [soon, 4] as const]) {
    if (!flight) continue;
    const at = { real: now - daysAgo * DAY, world: now };
    const seat = cabinOf(flight).seats.find((one) => /^(9|[1-3]\d)[AK]$/.test(one) && !takenBy(state, flight, one, at));
    if (!seat) continue;
    const { holdId } = holdSeat(state, at, "maria", flight.code, flight.code, seat);
    const payment = pay(state, at, "maria", [holdId], "4242424242424242");
    const passenger = { fullName: "Maria Papadaki", passport: "AB1234567" };
    confirm(state, at, "maria", flight.code, payment.id, [{ holdId, passenger }]);
  }
  for (const one of state.news) one.read = true;
  return state;
}
