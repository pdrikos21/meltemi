import type { Happening, Scenario, Simulation, SimulationCount, SimulationRule } from "../api";
import { addDays, dayOf, localTime } from "../format";
import { cabinOf } from "./cabin";
import { codeOf, type Flight, zoneOf } from "./flights";
import { HUB } from "./cities";
import { momentOf } from "./clock";
import { Refusal } from "./refusal";
import { cancel, confirm, holdSeat, type Now, pay, takenBy } from "./sales";
import { emptyState, type State, type Ticket } from "./state";

/** The same scenarios as Scenario.java and Story.java. */
const SIZES: Record<Scenario, { travellers: number; flights: number }> = {
  ONE_SEAT: { travellers: 2, flights: 1 },
  THOUSAND_BOOKINGS: { travellers: 1_000, flights: 5 },
  SOLD_OUT: { travellers: 1_000, flights: 1 },
  PAYMENT_OUTAGE: { travellers: 200, flights: 1 },
  AIRPORT_CLOSED: { travellers: 300, flights: 2 },
};
const CITIES = ["SKG", "HER", "RHO", "CFU", "JTR"];
const LAST_SEAT = "14C";
const SOLD_BEFORE = "h_before";
const CARD = "4242424242424242";


/**
 * The travellers of a simulation. They are functions that wait for each other inside of this page, and they use the
 * same rules as the rest of the demo on a copy of their own. The travellers of the real Meltemi are threads that
 * press on MongoDB, so the demo shows what happens but measures no speed.
 */
class Experiment {
  readonly runId = crypto.randomUUID();
  readonly state: State = emptyState();
  readonly flights: Flight[];
  readonly counts: Partial<Record<SimulationCount, number>> = {};
  readonly events: Simulation["events"] = [];
  checks: Simulation["checks"] = [];
  phase: Simulation["state"] = "RUNNING";
  private start = Date.now();
  private end = 0;
  private bankIsAway = false;
  private sameAnswers = true;

  constructor(
    readonly scenario: Scenario,
    private readonly world: number,
    private readonly pace: number,
  ) {
    const departure = `${addDays(dayOf(localTime(world, zoneOf(HUB))), 30)}T10:00`;
    this.flights = CITIES.slice(0, SIZES[scenario].flights).map((city) => ({
      code: codeOf(HUB, city, departure),
      origin: HUB,
      destination: city,
      departureAt: momentOf(departure, zoneOf(HUB)),
      durationMinutes: 55,
      priceCents: 6_900,
      crowd: 0,
      gate: null,
      delayMinutes: null,
      archived: false,
    }));
    for (const flight of this.flights) this.state.touched[flight.code] = { flight, seats: {} };
    const [first] = this.flights;
    if (scenario === "ONE_SEAT" && first) {
      for (const seat of cabinOf(first).seats) {
        if (seat !== LAST_SEAT) {
          this.seatsOf(first)[seat] = { state: "BOOKED", holdId: SOLD_BEFORE, holder: "somebody" };
        }
      }
    }
  }

  // ---------- What a traveller does ----------

  private now = (): Now => ({ real: Date.now(), world: this.world });
  private seatsOf = (flight: Flight) => this.state.touched[flight.code]?.seats ?? {};
  private wait = (from: number, to = from) =>
    new Promise((resolve) => setTimeout(resolve, (from + Math.random() * (to - from)) * this.pace));
  /** The way to the server and back. */
  private travel = () => this.wait(20, 180);
  /** People who watch two travellers need the time to read. */
  private rest = () => this.wait(1_200);

  private add(count: SimulationCount, number = 1) {
    this.counts[count] = (this.counts[count] ?? 0) + number;
  }

  /** @returns the ticket, or null when no seat was left */
  private async buy(who: string, flight: Flight): Promise<Ticket | null> {
    const holdId = await this.findSeat(who, flight);
    return holdId === null ? null : this.payAndConfirm(who, holdId);
  }

  /** Chooses any free seat, and another one when somebody was faster. */
  private async findSeat(who: string, flight: Flight): Promise<string | null> {
    for (;;) {
      const free = cabinOf(flight).seats.filter((seat) => !takenBy(this.state, flight, seat, this.now()));
      const seat = free[Math.floor(Math.random() * free.length)];
      await this.travel();
      if (seat === undefined) {
        this.add("TOLD_SOLD_OUT");
        return null;
      }
      const holdId = this.hold(who, flight, seat);
      if (holdId) return holdId;
      await this.travel();
    }
  }

  /** @returns null when somebody else has the seat */
  private hold(who: string, flight: Flight, seat: string): string | null {
    try {
      return holdSeat(this.state, this.now(), who, crypto.randomUUID(), flight.code, seat).holdId;
    } catch (error) {
      if (!(error instanceof Refusal && error.message === "SEAT_UNAVAILABLE")) throw error;
      this.add("SEAT_WAS_TAKEN");
      return null;
    }
  }

  private async payAndConfirm(who: string, holdId: string): Promise<Ticket> {
    await this.travel();
    // While the bank is away, half of the requests do not reach it, and the answers of the others get lost
    while (this.bankIsAway) {
      if (Math.random() < 0.5) {
        pay(this.state, this.now(), who, [holdId], CARD);
        this.add("UNHEARD_PAYMENTS");
      }
      this.add("ASKED_AGAIN");
      await this.wait(200, 600);
    }
    const payment = pay(this.state, this.now(), who, [holdId], CARD);
    const key = crypto.randomUUID();
    const passenger = { fullName: `Traveller ${who}`, passport: "SM0000001" };
    const ask = async () => {
      await this.travel();
      return confirm(this.state, this.now(), who, key, payment.id, [{ holdId, passenger }])[0] as Ticket;
    };
    const ticket = await ask();
    this.add("TICKETS");
    // Some of them never hear the first answer, so they ask again
    if (this.scenario === "ONE_SEAT" || Math.random() < 0.1) {
      this.add("CONFIRMED_TWICE");
      if ((await ask()).code !== ticket.code) this.sameAnswers = false;
    }
    return ticket;
  }

  private async giveBack(ticket: Ticket) {
    await this.travel();
    try {
      cancel(this.state, this.now(), ticket.userId, crypto.randomUUID(), ticket);
      this.add("CANCELLED");
      this.add("REFUNDED_CENTS", ticket.priceCents);
    } catch (error) {
      if (!(error instanceof Refusal && error.message === "ALREADY_CANCELLED")) throw error;
      this.add("ALREADY_CANCELLED");
    }
  }

  // ---------- What happens in each scenario ----------

  private tell(what: Happening, who: string | null = null, detail: string | null = null, tookMs: number | null = null) {
    this.events.push({ atMs: this.elapsedMs(), what, who, detail, tookMs });
  }

  /** The travellers share the flights equally, and all of them start before anybody waits for an answer. */
  private everybody<T>(act: (who: string, flight: Flight) => Promise<T>): Promise<T[]> {
    return Promise.all(
      Array.from({ length: SIZES[this.scenario].travellers }, (_, i) =>
        act(`traveller-${i + 1}`, this.flights[i % this.flights.length] as Flight),
      ),
    );
  }

  private async twoTravellersAndOneSeat() {
    const [flight] = this.flights as [Flight];
    this.tell("ONE_SEAT_LEFT", null, LAST_SEAT);
    await this.rest();
    this.tell("PRESSED_TOGETHER", null, LAST_SEAT);
    const pressed = Date.now();
    const press = async (who: string) => {
      await this.travel();
      const holdId = this.hold(who, flight, LAST_SEAT);
      this.tell(holdId ? "GOT_THE_SEAT" : "SEAT_TAKEN", who, LAST_SEAT, Date.now() - pressed);
      return { who, holdId };
    };
    const [one, two] = await Promise.all([press("Maria"), press("Nikos")]);
    const [winner, other] = one.holdId ? [one, two] : [two, one];
    await this.rest();
    const ticket = await this.payAndConfirm(winner.who, winner.holdId ?? "");
    this.tell("BOUGHT", winner.who, ticket.code);
    this.tell("SAME_TICKET", winner.who, ticket.code);
    await this.rest();
    await this.buy(other.who, flight);
    this.tell("SOLD_OUT", other.who);
    await this.rest();
    await this.giveBack(ticket);
    this.tell("CANCELLED", winner.who, LAST_SEAT);
    await this.rest();
    const second = await this.buy(other.who, flight);
    this.tell("BOUGHT", other.who, second?.code ?? null);
  }

  private async bankGoesAway() {
    const holds = await this.everybody((who, flight) => this.findSeat(who, flight).then((holdId) => ({ who, holdId })));
    this.start = Date.now();
    this.bankIsAway = true;
    this.tell("PAYMENTS_DOWN");
    const tickets = Promise.all(holds.map(({ who, holdId }) => this.payAndConfirm(who, holdId ?? "")));
    await this.wait(5_000);
    this.bankIsAway = false;
    this.tell("PAYMENTS_BACK");
    await tickets;
    this.tell("EVERYBODY_ANSWERED");
  }

  private async airportCloses() {
    const tickets = await this.everybody((who, flight) => this.buy(who, flight));
    await this.rest();
    this.start = Date.now();
    this.tell("AIRPORT_CLOSES");
    // Impatient people press the button twice
    await Promise.all([...tickets, ...tickets].map((ticket) => ticket && this.giveBack(ticket)));
    this.tell("EVERYBODY_ANSWERED");
  }

  async play() {
    try {
      if (this.scenario === "ONE_SEAT") await this.twoTravellersAndOneSeat();
      else if (this.scenario === "PAYMENT_OUTAGE") await this.bankGoesAway();
      else if (this.scenario === "AIRPORT_CLOSED") await this.airportCloses();
      else {
        this.tell("EVERYBODY_STARTS");
        await this.everybody((who, flight) => this.buy(who, flight));
        this.tell("EVERYBODY_ANSWERED");
      }
      this.end = Date.now();
      this.checks = this.audit();
      this.phase = "DONE";
    } catch (error) {
      console.error("The simulation stopped", error);
      this.phase = "FAILED";
    }
  }

  // ---------- What we learn ----------

  private elapsedMs = () => (this.end || Date.now()) - this.start;

  /** Counts the seats, the tickets and the money again and trusts no counter, as in Audit.java. */
  private audit(): Simulation["checks"] {
    const { tickets, payments } = this.state;
    const valid = tickets.filter((ticket) => !ticket.cancelled);
    const place = ({ flight, seat, holdId }: Ticket) => `${flight.code} ${seat} ${holdId}`;
    const taken = this.flights.flatMap((flight) =>
      Object.entries(this.seatsOf(flight))
        .filter(([, { holdId }]) => holdId !== SOLD_BEFORE)
        .map(([seat, { state, holdId }]) => (state === "BOOKED" ? `${flight.code} ${seat} ${holdId}` : "held")),
    );
    const charged = payments.filter(({ status }) => status !== "AUTHORIZED");
    const buyers = new Set(tickets.map(({ userId }) => userId)).size;
    const without = SIZES[this.scenario].travellers - buyers;
    const refused = this.counts.TOLD_SOLD_OUT ?? 0;
    const seats = this.flights.reduce((sum, flight) => sum + cabinOf(flight).seats.length, 0);
    const same = (one: string[], other: string[]) => one.toSorted().join() === other.toSorted().join();
    const results: Record<SimulationRule, boolean> = {
      NO_SEAT_TWICE: new Set(valid.map(({ flight, seat }) => `${flight.code} ${seat}`)).size === valid.length,
      SEATS_MATCH_TICKETS: same(taken, valid.map(place)),
      EVERYBODY_ANSWERED:
        this.scenario === "ONE_SEAT"
          ? without === 0 && refused === 1
          : without === refused && (without === 0 || buyers === seats),
      NOBODY_PAID_TWICE: same(
        charged.map(({ id }) => id),
        tickets.map(({ paymentId }) => paymentId),
      ),
      MONEY_MATCHES:
        charged.reduce((sum, { amountCents, refundedCents }) => sum + amountCents - refundedCents, 0) ===
        valid.reduce((sum, { priceCents }) => sum + priceCents, 0),
      SAME_ANSWER_TWICE: this.sameAnswers,
    };
    return (Object.entries(results) as [SimulationRule, boolean][]).map(([rule, ok]) => ({ rule, ok }));
  }

  view(): Simulation {
    const letter = (flight: Flight, seat: string) => {
      const taken = takenBy(this.state, flight, seat, this.now());
      return !taken ? "F" : taken.state === "BOOKED" ? "B" : "H";
    };
    return {
      runId: this.runId,
      scenario: this.scenario,
      state: this.phase,
      elapsedMs: this.elapsedMs(),
      travellers: SIZES[this.scenario].travellers,
      cabins: this.flights.map((flight) => ({
        flight: flight.code,
        destination: flight.destination,
        seats: cabinOf(flight)
          .seats.map((seat) => letter(flight, seat))
          .join(""),
      })),
      counts: { ...this.counts },
      events: [...this.events],
      speed: null,
      checks: this.checks,
    };
  }
}

/** One simulation at a time, as in the real Meltemi. */
export class Simulations {
  private latest: Experiment | null = null;

  view = () => this.latest?.view() ?? null;

  start(scenario: Scenario, world: number, pace: number): Simulation {
    if (this.latest?.phase === "RUNNING") throw new Refusal(409, "SIMULATION_RUNNING");
    if (!(scenario in SIZES)) throw new Refusal(400, "VALIDATION_FAILED", "scenario");
    this.latest = new Experiment(scenario, world, pace);
    void this.latest.play();
    return this.latest.view();
  }
}
