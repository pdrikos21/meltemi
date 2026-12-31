import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleX } from "lucide-react";
import { fetchStatus } from "../api";
import { Button } from "../components/Button";
import { Page } from "../components/Page";
import { t } from "../language";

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
    <Page title={t("System status")} intro={t("Whether every part of Meltemi is connected.")}>
      <div aria-live="polite">
        {isPending && <p className="pb-4">{t("Checking the system...")}</p>}
        {isError && <p className="pb-4 text-red-700">{t("The API did not answer. Start the backend, then check again.")}</p>}
        {status && !isError && (
          <ul className="-mt-4 divide-y divide-line">
            <Row
              label="API"
              ok={status.api === "UP"}
              detail={status.api === "UP" ? t("Running, instance {{name}}", { name: status.instance }) : t("Down")}
            />
            <Row
              label="MongoDB"
              ok={status.database === "UP"}
              detail={status.database === "UP" ? t("Connected") : t("Not reachable")}
            />
            <Row
              label={t("Transactions")}
              ok={status.transactionsSupported}
              detail={status.transactionsSupported ? t("Ready on replica set {{name}}", { name: status.replicaSet }) : t("Not available")}
            />
            <Row
              label="Redis"
              ok={status.cache === "UP"}
              detail={status.cache === "UP" ? t("Connected") : t("Away, MongoDB answers alone")}
            />
            <Row
              label="RabbitMQ"
              ok={status.messages === "UP"}
              detail={status.messages === "UP" ? t("Connected") : t("Away, notifications wait")}
            />
            <Row
              label={t("Upcoming flights")}
              ok={status.upcomingFlights > 0}
              detail={status.upcomingFlights > 0 ? t("{{number}} scheduled", { number: status.upcomingFlights }) : t("None yet")}
            />
          </ul>
        )}
      </div>
      <Button onClick={() => refetch()} disabled={isFetching}>
        {t("Check again")}
      </Button>
    </Page>
  );
}
