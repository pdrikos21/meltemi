export type SystemStatus = {
  api: string;
  database: string;
  replicaSet: string | null;
  transactionsSupported: boolean;
  upcomingFlights: number;
};

/** Reads the system status. A 503 still has a body, because the API itself is alive. */
export async function fetchStatus(signal: AbortSignal): Promise<SystemStatus> {
  const response = await fetch("/api/v1/status", { signal });
  if (!response.ok && response.status !== 503) {
    throw new Error(`Status request failed with HTTP ${response.status}`);
  }
  return (await response.json()) as SystemStatus;
}
