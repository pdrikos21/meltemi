/** What the live seats need from a WebSocket. */
export type LiveSocket = {
  onopen: (() => void) | null;
  onmessage: (() => void) | null;
  onclose: (() => void) | null;
  close(): void;
};

/**
 * The only two ways from the web app to the API. The demo has no server, so it puts its own answers here
 * before the first screen appears. Nothing else in the web app knows the difference.
 */
export const network = {
  request: (path: string, init: RequestInit): Promise<Response> => fetch(`/api/v1${path}`, init),

  socket(path: string): LiveSocket {
    const address = new URL(`/api/v1${path}`, window.location.href);
    address.protocol = address.protocol.replace("http", "ws");
    return new WebSocket(address) as LiveSocket;
  },
};
