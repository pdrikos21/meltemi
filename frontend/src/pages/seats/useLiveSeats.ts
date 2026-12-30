import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

const LONGEST_WAIT = 30_000;

/** 1, 2, 4... seconds with some luck, so after a restart of the API not everybody comes back at the same moment. */
function waitBeforeAttempt(failures: number): number {
  return Math.min(LONGEST_WAIT, 1_000 * 2 ** failures) * (0.5 + Math.random() / 2);
}

/**
 * Listens for changes of a flight and reads its seats again after each one.
 *
 * @returns true while the connection is open. When it is not, the caller has to ask from time to time
 */
export function useLiveSeats(flightCode: string): boolean {
  const queryClient = useQueryClient();
  const [live, setLive] = useState(false);

  useEffect(() => {
    let socket: WebSocket | undefined;
    let failures = 0;
    let left = false;
    // The message says only that something changed, and the usual request brings what this person may see
    const refresh = () => queryClient.invalidateQueries({ queryKey: ["seats", flightCode] });

    function connect() {
      const address = new URL(`/api/v1/flights/${encodeURIComponent(flightCode)}/live`, window.location.href);
      address.protocol = address.protocol.replace("http", "ws");
      socket = new WebSocket(address);
      socket.onopen = () => {
        failures = 0;
        setLive(true);
        // Something may have changed while nobody was listening
        refresh();
      };
      socket.onmessage = refresh;
      socket.onclose = () => {
        if (left) return;
        setLive(false);
        timer = setTimeout(connect, waitBeforeAttempt(failures++));
      };
    }

    let timer = setTimeout(connect, 0);
    return () => {
      left = true;
      clearTimeout(timer);
      socket?.close();
      setLive(false);
    };
  }, [flightCode, queryClient]);

  return live;
}
