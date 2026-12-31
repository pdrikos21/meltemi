import { network } from "./network";

/** Calls to the API. Cookies travel by themselves; this file adds the CSRF token and reads the errors. */

export type Account = {
  email: string;
  username: string | null;
  fullName: string;
  role: "PASSENGER" | "ADMIN";
  mustChangePassword: boolean;
};

export type SystemStatus = {
  api: string;
  /** Which instance of the API answered */
  instance: string;
  database: string;
  cache: string;
  messages: string;
  replicaSet: string | null;
  transactionsSupported: boolean;
  upcomingFlights: number;
};

/** An answer that is not a success. The code comes from the API; status 0 means that nobody answered. */
export class ApiFailure extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: string[];

  constructor(status: number, code: string, fields: string[] = []) {
    super(code);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

/** True when nobody knows whether the API did the work. Then the same request may be sent again. */
export const answerWasLost = (error: unknown) =>
  error instanceof ApiFailure && (error.status === 0 || error.status >= 500);

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await network.request(path, init);
  } catch (error) {
    // A cancelled request is not a failure of the API
    if (init.signal?.aborted) throw error;
    throw new ApiFailure(0, "UNREACHABLE");
  }
}

async function failure(response: Response): Promise<ApiFailure> {
  const body = (await response.json().catch(() => null)) as { code?: string; fields?: string[] } | null;
  return new ApiFailure(response.status, body?.code ?? "UNEXPECTED", body?.fields ?? []);
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await send(path, { signal });
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}

function csrfToken(): string | null {
  const match = /(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie);
  return match?.[1] ?? null;
}

async function change<T>(
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: object,
  headers?: Record<string, string>,
): Promise<T> {
  // Signing out removes the token, and any GET brings a new one
  if (!csrfToken()) await send("/auth/me", {});
  const response = await send(path, {
    method,
    headers: { "Content-Type": "application/json", "X-XSRF-TOKEN": csrfToken() ?? "", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw await failure(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const post = <T>(path: string, body?: object) => change<T>("POST", path, body);

/** The signed-in account, or null for a visitor. */
export async function fetchAccount(signal?: AbortSignal): Promise<Account | null> {
  try {
    return await get<Account>("/auth/me", signal);
  } catch (error) {
    if (error instanceof ApiFailure && error.status === 401) return null;
    throw error;
  }
}

export type Registration = {
  email: string;
  username: string;
  fullName: string;
  passport: string;
  password: string;
};

export const register = (registration: Registration) => post<Account>("/auth/register", registration);
export const signIn = (login: string, password: string) => post<Account>("/auth/login", { login, password });
export const signOut = () => post<void>("/auth/logout");
export const changePassword = (currentPassword: string, newPassword: string) =>
  post<Account>("/auth/change-password", { currentPassword, newPassword });

/** Returns the code that opens the account again. The API never shows it a second time. */
export const deactivateAccount = async (password: string) =>
  (await post<{ code: string }>("/accounts/me/deactivate", { password })).code;
export const reactivateAccount = (passport: string, code: string) =>
  post<void>("/accounts/reactivate", { passport, code });

export type Area = "GREECE" | "EUROPE" | "AFRICA" | "ASIA" | "AMERICAS" | "OCEANIA";
export type Airport = {
  code: string;
  city: string;
  area: Area;
  latitude: number;
  longitude: number;
  timeZone: string;
};

/** Times are local: the departure at the origin, the arrival at the destination. */
export type Flight = {
  code: string;
  origin: string;
  destination: string;
  departure: string;
  arrival: string;
  durationMinutes: number;
  priceCents: number;
  availableSeats: number;
  heldSeats: number;
  bookedSeats: number;
  /** what the booked seats brought in */
  soldCents: number;
};

/**
 * What a passenger sees of a flight.
 * @property priceCents the price of a usual seat
 * @property lowestPriceCents the price of the cheapest free seat. It is higher when only seats with more legroom are left
 */
export type SearchResult = Omit<Flight, "heldSeats" | "bookedSeats" | "soldCents"> & { lowestPriceCents: number };
/** @property back the day of the return flight, or empty. The API does not need it, because a return is its own search */
export type FlightSearch = { from: string; to: string; date: string; back: string };

/** @property sold every ticket since the first day, also the ones that were refunded later */
export type Report = {
  sold: { count: number; cents: number };
  refunded: { count: number; cents: number };
  upcoming: { flights: number; seats: number; booked: number; held: number };
};
export const fetchReport = (signal?: AbortSignal) => get<Report>("/admin/reports", signal);

export type NewFlight = Pick<Flight, "origin" | "destination" | "departure" | "durationMinutes" | "priceCents">;

export const fetchAirports = (signal?: AbortSignal) => get<Airport[]>("/airports", signal);
export const searchFlights = (from: string, to: string, date: string, signal?: AbortSignal) =>
  get<SearchResult[]>(`/flights?${new URLSearchParams({ from, to, date })}`, signal);

/**
 * A city with free seats in the coming weeks.
 * @property date the first day with the lowest price
 */
export type Destination = { airport: string; lowestPriceCents: number; date: string; durationMinutes: number };

/** The cheapest city comes first. */
export const fetchDestinations = (from: string, signal?: AbortSignal) =>
  get<Destination[]>(`/destinations?${new URLSearchParams({ from })}`, signal);

/** @property lowestPriceCents null when no flight of the day has a free seat */
export type DayPrice = { date: string; lowestPriceCents: number | null };

/** The lowest price for each of some days in a row. */
export const fetchDays = (from: string, to: string, start: string, days: number, signal?: AbortSignal) =>
  get<DayPrice[]>(`/flights/days?${new URLSearchParams({ from, to, start, days: String(days) })}`, signal);

export type SeatStatus = "FREE" | "MINE" | "HELD" | "BOOKED";
/** @property extraCents what a seat with more legroom costs on top of the usual price */
export type Seat = { number: string; status: SeatStatus; extraCents?: number };
/** @property priceCents what this seat costs in total */
export type Hold = { holdId: string; seat: string; expiresAt: string; priceCents: number };

/**
 * When an answer was made.
 * @property now the clock of the server
 * @property receivedAt the clock of this device at the same moment
 */
type Moment = { now: string; receivedAt: number };
export type SeatMap = Moment & { flight: SearchResult; seats: Seat[]; myHolds: Hold[] };
export type HeldFlight = { flight: SearchResult; holds: Hold[] };
/** Everything that the next payment covers. The next departure comes first. */
export type Checkout = Moment & { flights: HeldFlight[] };

export async function fetchSeats(code: string, signal?: AbortSignal): Promise<SeatMap> {
  const map = await get<Omit<SeatMap, "receivedAt">>(`/flights/${encodeURIComponent(code)}/seats`, signal);
  return { ...map, receivedAt: Date.now() };
}

export async function fetchCheckout(signal?: AbortSignal): Promise<Checkout> {
  const checkout = await get<Omit<Checkout, "receivedAt">>("/holds", signal);
  return { ...checkout, receivedAt: Date.now() };
}

/** Milliseconds until a hold ends. This device only measures how long ago the server answered. */
export function timeLeft(hold: Hold, answer: Moment, time: number): number {
  return Date.parse(hold.expiresAt) - Date.parse(answer.now) - Math.max(0, time - answer.receivedAt);
}

/** Keep the same key when you repeat a request, so a lost answer cannot turn into a second hold. */
export const holdSeat = (code: string, seat: string, key: string) =>
  change<unknown>("POST", `/flights/${encodeURIComponent(code)}/holds`, { seat }, { "Idempotency-Key": key });
export const releaseHold = (holdId: string) => change<void>("DELETE", `/holds/${holdId}`);

/** Who flies on a held seat. */
export type TicketRequest = { holdId: string; passenger: { fullName: string; passport: string } };

/** A ticket. Times are local, like the times of a flight. */
export type Booking = Omit<Flight, "code" | "availableSeats" | "heldSeats" | "bookedSeats" | "soldCents"> & {
  code: string;
  /** the same for all the tickets that were bought together */
  tripCode: string;
  tripSize: number;
  /** the secret of the QR code */
  boardingToken: string;
  status: "CONFIRMED" | "CANCELLED";
  flightCode: string;
  seat: string;
  passenger: string;
  passportEnding: string;
  cardLast4: string;
  bookedAt: string;
  cancelledAt: string | null;
  checkedIn: boolean;
  /** true after the ticket passed the gate */
  boarded: boolean;
  canCheckIn: boolean;
  canCancel: boolean;
};

export type CheckResult = "VALID" | "NOT_CHECKED_IN" | "BOARDED" | "CANCELLED" | "GATE_CLOSED" | "DEPARTED";
/** What anybody who scans a ticket may know about it. */
export type TicketCheck = Pick<Booking, "flightCode" | "origin" | "destination" | "departure" | "seat" | "passenger"> & {
  result: CheckResult;
};

export const checkTicket = (token: string, signal?: AbortSignal) =>
  get<TicketCheck>(`/boarding/${encodeURIComponent(token)}`, signal);

export type HistoryFilter = { destination: string; sort: "newest" | "oldest" };
export type Extremes = { mostExpensive: Booking | null; cheapest: Booking | null };

/** Only the payment simulator gets the card number. Everything after it works with the payment id. */
export const payForHolds = async (holdIds: string[], cardNumber: string) =>
  (await post<{ paymentId: string }>("/payments", { holdIds, cardNumber })).paymentId;
/** Every seat of the payment gets its ticket, or none does. */
export const confirmTrip = (trip: { paymentId: string; tickets: TicketRequest[] }, key: string) =>
  change<Booking[]>("POST", "/bookings", trip, { "Idempotency-Key": key });
export const fetchTrip = (code: string, signal?: AbortSignal) =>
  get<Booking[]>(`/bookings/trips/${encodeURIComponent(code)}`, signal);
export const fetchBooking = (code: string, signal?: AbortSignal) =>
  get<Booking>(`/bookings/${encodeURIComponent(code)}`, signal);
export const cancelBooking = (code: string, key: string) =>
  change<Booking>("POST", `/bookings/${encodeURIComponent(code)}/cancel`, undefined, { "Idempotency-Key": key });

export const checkIn = (code: string) => change<Booking>("POST", `/bookings/${encodeURIComponent(code)}/check-in`);

export type Notification = Pick<Booking, "destination" | "seat" | "priceCents"> & {
  id: string;
  type: "BOOKING_CONFIRMED" | "BOOKING_CANCELLED";
  bookingCode: string;
  createdAt: string;
  read: boolean;
};

/** The latest ones, the newest first. */
export const fetchNotifications = (signal?: AbortSignal) => get<Notification[]>("/notifications", signal);
export const readNotifications = (ids: string[]) => change<void>("POST", "/notifications/read", { ids });

/** An empty destination means all of them. */
export const fetchBookings = ({ destination, sort }: HistoryFilter, signal?: AbortSignal) =>
  get<Booking[]>(`/bookings?${new URLSearchParams({ ...(destination && { destination }), sort })}`, signal);
export const fetchExtremes = (signal?: AbortSignal) => get<Extremes>("/bookings/extremes", signal);

export const fetchTimetable = (signal?: AbortSignal) => get<Flight[]>("/admin/flights", signal);
export const createFlight = (flight: NewFlight) => post<Flight>("/admin/flights", flight);
export const changePrice = (code: string, priceCents: number) =>
  change<Flight>("PATCH", `/admin/flights/${code}/price`, { priceCents });
export const archiveFlight = (code: string) => change<void>("DELETE", `/admin/flights/${code}`);

/**
 * The time of the airline, which can pass faster than the real one.
 * @property now what the clocks of the airline show
 * @property realNow the real time of the same moment
 * @property speed 1 means that both pass equally fast
 */
export type World = { now: string; realNow: string; speed: number };

export const fetchWorld = (signal?: AbortSignal) => get<World>("/world", signal);
export const changeSpeed = (speed: number) => change<World>("PUT", "/admin/world", { speed });
export const backToRealTime = () => change<World>("DELETE", "/admin/world");

/** In the order that every flight goes through */
export const STAGES = [
  "SCHEDULED",
  "CHECK_IN_OPEN",
  "BOARDING",
  "GATE_CLOSED",
  "PUSHBACK",
  "TAXIING",
  "TAKEOFF",
  "CLIMBING",
  "CRUISING",
  "DESCENDING",
  "LANDED",
  "ARRIVED",
  "COMPLETED",
] as const;
export type Stage = (typeof STAGES)[number];

/**
 * Where a flight is right now.
 * @property expectedDeparture the departure with the delay that is known by now
 * @property gate null until the airport announces it
 */
export type FlightStatus = Pick<Flight, "code" | "origin" | "destination" | "departure" | "arrival"> & {
  stage: Stage;
  expectedDeparture: string;
  expectedArrival: string;
  delayMinutes: number;
  gate: string | null;
};

export type Direction = "departures" | "arrivals";

export const fetchBoard = (airport: string, direction: Direction, signal?: AbortSignal) =>
  get<FlightStatus[]>(`/airports/${airport}/${direction}`, signal);

/**
 * A flight with everything that a map needs to move it.
 * @property starts when each stage begins, in the time of the airline. Nobody knows it for the first one
 */
export type FlightCourse = { flight: FlightStatus; starts: Record<Exclude<Stage, "SCHEDULED">, string> };

export const fetchCourse = (code: string, signal?: AbortSignal) =>
  get<FlightCourse>(`/flights/${encodeURIComponent(code)}/status`, signal);
export const fetchAirborne = (signal?: AbortSignal) => get<FlightCourse[]>("/flights/airborne", signal);

/** Null gives the decision back to the airline. */
export type Operations = { delayMinutes: number | null; gate: string | null };

export const changeOperations = (code: string, operations: Operations) =>
  change<FlightStatus>("PUT", `/admin/flights/${code}/operations`, operations);

/** One line of the list at a gate */
export type ExpectedPassenger = { seat: string; passenger: string; checkedIn: boolean; boarded: boolean };
export type BoardingAnswer =
  | "BOARDED"
  | "ALREADY_BOARDED"
  | "NOT_CHECKED_IN"
  | "WRONG_FLIGHT"
  | "CANCELLED"
  | "BOARDING_NOT_OPEN"
  | "GATE_CLOSED";
/**
 * What a gate shows after a scan. Only BOARDED lets the passenger through.
 * @property flightCode the flight of the ticket, which can be another one
 */
export type BoardingResult = {
  result: BoardingAnswer;
  flightCode: string;
  seat: string;
  passenger: string;
  boardedAt: string | null;
};

export const fetchPassengers = (flight: string, signal?: AbortSignal) =>
  get<ExpectedPassenger[]>(`/admin/flights/${encodeURIComponent(flight)}/passengers`, signal);
/** @param scanId the same for a repeated request, so a lost answer does not look like a used ticket */
export const board = (flight: string, ticket: string, scanId: string) =>
  change<BoardingResult>("POST", `/admin/flights/${encodeURIComponent(flight)}/boarding`, { ticket, scanId });

/** Returns the temporary password. The API never shows it a second time. */
export const createAdmin = async (fullName: string, email: string) =>
  (await post<{ temporaryPassword: string }>("/admin/users", { fullName, email })).temporaryPassword;

/** Reads the system status. A 503 still has a body, because the API itself is alive. */
export type Scenario = "ONE_SEAT" | "THOUSAND_BOOKINGS" | "SOLD_OUT" | "PAYMENT_OUTAGE" | "AIRPORT_CLOSED";
export type SimulationCount =
  | "TICKETS"
  | "SEAT_WAS_TAKEN"
  | "TOLD_SOLD_OUT"
  | "ASKED_AGAIN"
  | "CONFIRMED_TWICE"
  | "UNHEARD_PAYMENTS"
  | "CANCELLED"
  | "ALREADY_CANCELLED"
  | "REFUNDED_CENTS";
export type SimulationRule =
  | "NO_SEAT_TWICE"
  | "SEATS_MATCH_TICKETS"
  | "EVERYBODY_ANSWERED"
  | "NOBODY_PAID_TWICE"
  | "MONEY_MATCHES"
  | "SAME_ANSWER_TWICE";
export type Happening =
  | "ONE_SEAT_LEFT"
  | "PRESSED_TOGETHER"
  | "GOT_THE_SEAT"
  | "SEAT_TAKEN"
  | "BOUGHT"
  | "SAME_TICKET"
  | "SOLD_OUT"
  | "CANCELLED"
  | "EVERYBODY_STARTS"
  | "PAYMENTS_DOWN"
  | "PAYMENTS_BACK"
  | "AIRPORT_CLOSES"
  | "EVERYBODY_ANSWERED";
/**
 * One moment of a simulation.
 * @property who a traveller, or null when it is about all of them
 * @property detail a seat or a booking code
 * @property tookMs how long the traveller waited for this answer
 */
export type SimulationEvent = {
  atMs: number;
  what: Happening;
  who: string | null;
  detail: string | null;
  tookMs: number | null;
};
/** @property seats one letter for each seat: F free, H held, B booked */
export type SimulatedCabin = { flight: string; destination: string; seats: string };
export type Simulation = {
  runId: string;
  scenario: Scenario;
  state: "PREPARING" | "RUNNING" | "DONE" | "FAILED";
  elapsedMs: number;
  travellers: number;
  cabins: SimulatedCabin[];
  /** Only the ones that happened */
  counts: Partial<Record<SimulationCount, number>>;
  events: SimulationEvent[];
  speed: {
    answers: number;
    perSecond: number;
    halfMs: number;
    most95Ms: number;
    most99Ms: number;
    longestMs: number;
  } | null;
  /** Empty until the end */
  checks: { rule: SimulationRule; ok: boolean }[];
};

/** The simulation that runs or the last one, null when nobody has started any. */
export async function fetchSimulation(signal?: AbortSignal): Promise<Simulation | null> {
  const response = await send("/simulation", { signal });
  if (!response.ok) throw await failure(response);
  return response.status === 204 ? null : ((await response.json()) as Simulation);
}
export const startSimulation = (scenario: Scenario) => post<Simulation>("/simulation", { scenario });

export async function fetchStatus(signal?: AbortSignal): Promise<SystemStatus> {
  const response = await send("/status", { signal });
  if (!response.ok && response.status !== 503) throw await failure(response);
  return (await response.json()) as SystemStatus;
}
