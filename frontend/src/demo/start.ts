import { type LiveSocket, network } from "../network";
import { worldNow } from "./clock";
import { crowdMoves } from "./crowd";
import { firstState } from "./people";
import { answer, type Session } from "./server";
import { Simulations } from "./simulation";
import { browserStore, memoryStore, type Store } from "./state";

const SIGNED_IN = "meltemi.demo.account";
const NOBODY = "nobody";
/** How often the crowd does something on a flight that is on the screen */
const CROWD_EVERY_MS = 6_000;

/** Another tab hears about every change over this. */
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("meltemi-demo");
const listeners = new Set<() => void>();
const tellEverybody = () => {
  for (const listener of listeners) listener();
};

let store: Store | undefined;

/**
 * Each tab remembers its own person. A new tab starts with the person of the last sign-in, like a real website,
 * and from then on somebody else can sign in there. So one visitor can be two passengers who want the same seat.
 */
const session: Session = {
  get() {
    const here = sessionStorage.getItem(SIGNED_IN) ?? localStorage.getItem(SIGNED_IN) ?? NOBODY;
    sessionStorage.setItem(SIGNED_IN, here);
    return here === NOBODY ? null : here;
  },
  set(accountId) {
    sessionStorage.setItem(SIGNED_IN, accountId ?? NOBODY);
    localStorage.setItem(SIGNED_IN, accountId ?? NOBODY);
  },
};

/** For a browser that lets nobody save anything. It forgets the person with the next reload. */
function sessionInMemory(): Session {
  let person: string | null = null;
  return {
    get: () => person,
    set: (accountId) => {
      person = accountId;
    },
  };
}

function canSave(): boolean {
  try {
    session.get();
    return true;
  } catch {
    return false;
  }
}

/** Tells the seat map that something changed, as the WebSocket of the real Meltemi does. */
function openSocket(path: string, saved: Store): LiveSocket {
  const code = decodeURIComponent(/^\/flights\/([^/]+)\/live$/.exec(path)?.[1] ?? "");
  const listener = () => socket.onmessage?.();
  const crowd = setInterval(() => {
    // Nobody watches a tab in the background
    if (document.hidden) return;
    void saved
      .change((state) => {
        const real = Date.now();
        return crowdMoves(state, { real, world: worldNow(state.world, real) }, code);
      })
      .then((moved) => {
        if (!moved) return;
        tellEverybody();
        channel?.postMessage("changed");
      });
  }, CROWD_EVERY_MS);
  const socket: LiveSocket = {
    onopen: null,
    onmessage: null,
    onclose: null,
    close() {
      clearInterval(crowd);
      listeners.delete(listener);
    },
  };
  listeners.add(listener);
  setTimeout(() => socket.onopen?.(), 0);
  return socket;
}

/** Puts Meltemi into this browser: from now on the web app gets every answer from here, and nothing leaves the page. */
export async function startDemo() {
  const person = canSave() ? session : sessionInMemory();
  // Some private windows have no database. Then the demo forgets everything with the next reload
  const saved = await browserStore(firstState).catch(async () => memoryStore(await firstState()));
  store = saved;
  const simulations = new Simulations();
  channel?.addEventListener("message", tellEverybody);

  network.request = async (path, init) => {
    const response = await answer({ store: saved, session: person, simulations, pace: 1 }, path, init);
    if ((init.method ?? "GET") !== "GET") {
      tellEverybody();
      channel?.postMessage("changed");
    }
    return response;
  };
  network.socket = (path) => openSocket(path, saved);
}

/** Forgets everything that the visitor did, and opens the start page again. */
export async function startAgain() {
  await store?.clear();
  try {
    sessionStorage.removeItem(SIGNED_IN);
    localStorage.removeItem(SIGNED_IN);
  } catch {
    // Nothing was saved
  }
  window.location.assign(import.meta.env.BASE_URL);
}
