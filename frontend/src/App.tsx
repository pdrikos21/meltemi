import { useEffect, useState } from "react";
import { fetchStatus, type SystemStatus } from "./status";

type View =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; status: SystemStatus };

function Row({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <li className="flex items-center justify-between gap-6 py-4">
      <span className="font-medium">{label}</span>
      {/* State is written in words too, never shown by colour alone */}
      <span className={ok ? "text-emerald-800" : "text-red-700"}>{detail}</span>
    </li>
  );
}

export default function App() {
  const [view, setView] = useState<View>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Cancels the request if the screen closes or the user retries
    const controller = new AbortController();
    fetchStatus(controller.signal)
      .then((status) => setView({ kind: "ready", status }))
      .catch(() => {
        if (!controller.signal.aborted) setView({ kind: "failed" });
      });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setView({ kind: "loading" });
    setAttempt((n) => n + 1);
  }

  return (
    <div className="min-h-dvh">
      <header className="bg-aegean text-white">
        <div className="mx-auto max-w-3xl px-6 pt-8 pb-16">
          <p className="flex items-center gap-3 text-xl font-semibold">
            <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
              <path
                d="M4 12h16a3.5 3.5 0 1 0-3.5-3.5M4 17h23M4 22h13a3 3 0 1 1-3 3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            Meltemi
          </p>
          <h1 className="mt-12 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            One seat. One passenger.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-white/85">
            Flight search and booking are on the way. For now, this page checks that every part of
            the system is connected.
          </p>
        </div>
      </header>

      <main className="mx-auto -mt-8 max-w-3xl px-6 pb-16">
        <section className="rounded-xl border border-line bg-white p-6" aria-live="polite">
          <h2 className="text-lg font-semibold">System status</h2>

          {view.kind === "loading" && <p className="py-4">Checking the system...</p>}

          {view.kind === "failed" && (
            <p className="py-4 text-red-700">
              The API did not answer. Start the backend, then check again.
            </p>
          )}

          {view.kind === "ready" && (
            <ul className="divide-y divide-line">
              <Row label="API" ok={view.status.api === "UP"} detail={view.status.api === "UP" ? "Running" : "Down"} />
              <Row
                label="MongoDB"
                ok={view.status.database === "UP"}
                detail={view.status.database === "UP" ? "Connected" : "Not reachable"}
              />
              <Row
                label="Transactions"
                ok={view.status.transactionsSupported}
                detail={
                  view.status.transactionsSupported
                    ? `Ready on replica set ${view.status.replicaSet}`
                    : "Not available"
                }
              />
              <Row
                label="Upcoming flights"
                ok={view.status.upcomingFlights > 0}
                detail={view.status.upcomingFlights > 0 ? `${view.status.upcomingFlights} scheduled` : "None yet"}
              />
            </ul>
          )}

          <button
            type="button"
            onClick={retry}
            disabled={view.kind === "loading"}
            className="mt-4 rounded-lg bg-aegean px-4 py-2.5 font-medium text-white hover:bg-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean disabled:opacity-60"
          >
            Check again
          </button>
        </section>
      </main>
    </div>
  );
}
