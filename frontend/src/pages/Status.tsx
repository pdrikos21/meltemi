import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleX } from "lucide-react";
import { fetchStatus } from "../api";
import { Button } from "../components/Button";
import { Page } from "../components/Page";

function Row({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  const Icon = ok ? CircleCheck : CircleX;
  return (
    <li className="flex items-center justify-between gap-6 py-4">
      <span className="font-medium">{label}</span>
      {/* State is written in words too, never shown by colour alone */}
      <span className={`flex items-center gap-2 font-semibold ${ok ? "text-emerald-800" : "text-red-700"}`}>
        <Icon className="size-5" aria-hidden="true" />
        {detail}
      </span>
    </li>
  );
}

export function Status() {
  const { data: status, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ["status"],
    queryFn: ({ signal }) => fetchStatus(signal),
    retry: false,
  });

  return (
    <Page title="System status" intro="Whether every part of Meltemi is connected.">
      <div aria-live="polite">
        {isPending && <p className="pb-4">Checking the system...</p>}
        {isError && <p className="pb-4 text-red-700">The API did not answer. Start the backend, then check again.</p>}
        {status && !isError && (
          <ul className="-mt-4 divide-y divide-line">
            <Row label="API" ok={status.api === "UP"} detail={status.api === "UP" ? "Running" : "Down"} />
            <Row
              label="MongoDB"
              ok={status.database === "UP"}
              detail={status.database === "UP" ? "Connected" : "Not reachable"}
            />
            <Row
              label="Transactions"
              ok={status.transactionsSupported}
              detail={status.transactionsSupported ? `Ready on replica set ${status.replicaSet}` : "Not available"}
            />
            <Row
              label="Upcoming flights"
              ok={status.upcomingFlights > 0}
              detail={status.upcomingFlights > 0 ? `${status.upcomingFlights} scheduled` : "None yet"}
            />
          </ul>
        )}
      </div>
      <Button onClick={() => refetch()} disabled={isFetching}>
        Check again
      </Button>
    </Page>
  );
}
