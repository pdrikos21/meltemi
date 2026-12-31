import type { Notification } from "../api";
import { REAL_TIME, type WorldSetting } from "./clock";
import type { Flight } from "./flights";

/** @property secret a hash of the password, made with the salt of this browser. The password itself is not kept */
export type Account = {
  id: string;
  email: string;
  username: string | null;
  fullName: string;
  passport: string | null;
  role: "PASSENGER" | "ADMIN";
  secret: string;
  mustChangePassword: boolean;
  /** a hash of the code that opens a closed account again */
  reopenSecret: string | null;
};

/** @property expiresAt only for a held seat */
export type TakenSeat = { state: "HELD" | "BOOKED"; holdId: string; holder: string; expiresAt?: number };
/** A flight that somebody changed, with every seat that is not free or of the crowd. */
export type TouchedFlight = { flight: Flight; seats: Record<string, TakenSeat> };

export type Hold = { holdId: string; userId: string; flight: string; seat: string; expiresAt: number };
export type Payment = {
  id: string;
  userId: string;
  holdIds: string[];
  amountCents: number;
  refundedCents: number;
  cardLast4: string;
  status: "AUTHORIZED" | "CAPTURED" | "REFUNDED";
};

/** @property flight a copy of what the passenger bought */
export type Ticket = {
  code: string;
  tripCode: string;
  tripSize: number;
  boardingToken: string;
  userId: string;
  holdId: string;
  flight: Flight;
  seat: string;
  passenger: { fullName: string; passport: string };
  priceCents: number;
  paymentId: string;
  cardLast4: string;
  cancelled: boolean;
  bookedAt: number;
  cancelledAt: number | null;
  checkedInAt: number | null;
  boardedAt: number | null;
  scanId: string | null;
};

/** Everything that the demo knows. It is one object, so it is saved completely or not at all. */
export type State = {
  salt: string;
  accounts: Account[];
  world: WorldSetting;
  touched: Record<string, TouchedFlight>;
  holds: Record<string, Hold>;
  payments: Payment[];
  tickets: Ticket[];
  /** What a repeated request did the first time, by person, action and Idempotency-Key */
  requests: Record<string, string>;
  news: (Notification & { userId: string })[];
};

export const emptyState = (): State => ({
  salt: crypto.randomUUID(),
  accounts: [],
  world: REAL_TIME,
  touched: {},
  holds: {},
  payments: [],
  tickets: [],
  requests: {},
  news: [],
});

/** Where the demo keeps its state. A change that fails leaves everything as it was. */
export type Store = {
  read(): Promise<State>;
  change<T>(work: (state: State) => T): Promise<T>;
  clear(): Promise<void>;
};

/** For tests, and for browsers that keep nothing. */
export function memoryStore(state: State): Store {
  let saved = structuredClone(state);
  return {
    read: async () => structuredClone(saved),
    change: async (work) => {
      const copy = structuredClone(saved);
      const answer = work(copy);
      saved = copy;
      return answer;
    },
    clear: async () => {
      saved = structuredClone(state);
    },
  };
}

const PLACE = "state";
const NAME = "meltemi-demo-1";

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/**
 * The database of this browser. Its transactions run one after the other, also between two tabs.
 * So two passengers in two tabs cannot both read that a seat is free.
 *
 * @param first makes the state of somebody who has never been here
 */
export async function browserStore(first: () => Promise<State>): Promise<Store> {
  const opening = indexedDB.open(NAME, 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore(PLACE);
  const database = await done(opening);

  const save = (state: State) => done(database.transaction(PLACE, "readwrite").objectStore(PLACE).put(state, PLACE));
  const find = (): Promise<State | undefined> => done(database.transaction(PLACE).objectStore(PLACE).get(PLACE));

  const store: Store = {
    read: async () => {
      const known = await find();
      if (known) return known;
      await save(await first());
      return store.read();
    },
    change: async <T>(work: (state: State) => T) => {
      await store.read();
      return new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(PLACE, "readwrite");
        const place = transaction.objectStore(PLACE);
        const reading: IDBRequest<State> = place.get(PLACE);
        let answer: T;
        let refusal: unknown;
        reading.onsuccess = () => {
          try {
            answer = work(reading.result);
            place.put(reading.result, PLACE);
          } catch (error) {
            refusal = error;
            transaction.abort();
          }
        };
        // Only now the change is really there
        transaction.oncomplete = () => resolve(answer);
        transaction.onabort = () => reject(refusal ?? transaction.error);
      });
    },
    clear: async () => {
      await done(database.transaction(PLACE, "readwrite").objectStore(PLACE).delete(PLACE));
    },
  };
  await store.read();
  return store;
}
