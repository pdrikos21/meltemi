import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import App from "./App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function reply(body: object, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

const healthy = {
  api: "UP",
  database: "UP",
  replicaSet: "rs0",
  transactionsSupported: true,
  upcomingFlights: 84,
};

test("shows that every part is connected", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => reply(healthy)));
  render(<App />);
  expect(await screen.findByText("Ready on replica set rs0")).toBeTruthy();
  expect(screen.getByText("84 scheduled")).toBeTruthy();
});

test("tells an unreachable database apart from an unreachable API", async () => {
  const body = {
    api: "UP",
    database: "DOWN",
    replicaSet: null,
    transactionsSupported: false,
    upcomingFlights: 0,
  };
  vi.stubGlobal("fetch", vi.fn(async () => reply(body, 503)));
  render(<App />);
  expect(await screen.findByText("Not reachable")).toBeTruthy();
  expect(screen.getByText("Running")).toBeTruthy();
});

test("recovers with Check again after the API was down", async () => {
  const fetchMock = vi
    .fn()
    .mockRejectedValueOnce(new Error("connection refused"))
    .mockImplementation(async () => reply(healthy));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await screen.findByText(/did not answer/);
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(await screen.findByText("Connected")).toBeTruthy();
});
