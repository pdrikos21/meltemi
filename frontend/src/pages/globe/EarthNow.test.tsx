import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../../account";
import type { Airport } from "../../api";
import { EarthNow } from "./EarthNow";
import type { GlobeProps } from "./Globe";

const device = vi.hoisted(() => ({ draws3D: true, breaks: false }));

// jsdom has no graphics card, so these tests check what stands beside the globe and what a press on it does
vi.mock("../seats/cabinChoice", () => ({ canDraw3D: () => device.draws3D }));
vi.mock("./Globe", () => ({
  Globe: ({ airports, onChoose }: GlobeProps) => {
    if (device.breaks) throw new Error("No picture today");
    return airports.map((airport) => (
      <button key={airport.code} type="button" onClick={() => onChoose(airport)}>
        {`Point of ${airport.city}`}
      </button>
    ));
  },
}));

const place = (code: string, city: string, latitude: number, longitude: number, timeZone: string): Airport => ({
  code, city, area: "EUROPE", latitude, longitude, timeZone,
});
const airports = [
  place("ATH", "Athens", 37.9364, 23.9445, "Europe/Athens"),
  place("HND", "Tokyo", 35.5494, 139.7798, "Asia/Tokyo"),
  place("SYD", "Sydney", -33.9461, 151.1772, "Australia/Sydney"),
  place("LHR", "London", 51.47, -0.4543, "Europe/London"),
  place("PRG", "Prague", 50.1008, 14.26, "Europe/Prague"),
];

function open() {
  const queryClient = createQueryClient(0);
  queryClient.setQueryData(["airports"], airports);
  const now = "2026-12-31T12:00:00Z";
  queryClient.setQueryData(["world"], { now, realNow: now, speed: 1, receivedAt: Date.now() });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <EarthNow signedIn={false} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  device.draws3D = true;
  device.breaks = false;
  vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("connection refused")));
  // The part of the page is always on the screen
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private seen: (entries: { isIntersecting: boolean }[]) => void) {}
      observe = () => this.seen([{ isIntersecting: true }]);
      disconnect = () => {};
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("shows the clock and the light of a city, and of another one after a press on the globe", async () => {
  const user = userEvent.setup();
  open();
  expect(screen.getByRole("heading", { name: "Tokyo" })).toBeTruthy();
  expect(screen.getByText("21:00")).toBeTruthy();
  expect(screen.getByText("It is night")).toBeTruthy();

  await user.click(await screen.findByRole("button", { name: "Point of Prague" }));
  expect(screen.getByRole("heading", { name: "Prague" })).toBeTruthy();
  expect(screen.getByText("13:00")).toBeTruthy();
  expect(screen.getByText("It is day")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Flights to Prague" })).toBeTruthy();

  // Prague is not on the journey, so it goes on from one of its ends
  await user.click(screen.getByRole("button", { name: "Previous city" }));
  expect(screen.getByRole("heading", { name: "London" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Next city" }));
  expect(screen.getByRole("heading", { name: "Tokyo" })).toBeTruthy();
});

test("the globe travels by itself until somebody stops it", async () => {
  open();
  await screen.findByRole("button", { name: "Point of Prague" });
  cleanup();
  vi.useFakeTimers();
  open();
  await act(() => vi.advanceTimersByTimeAsync(7_100));
  expect(screen.getByRole("heading", { name: "Sydney" })).toBeTruthy();
  act(() => screen.getByRole("button", { name: "Stop the journey" }).click());
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(screen.getByRole("heading", { name: "Sydney" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Travel around the world" })).toBeTruthy();
});

test("without a graphics card, or when the globe breaks, the cities stay", async () => {
  device.draws3D = false;
  open();
  expect(screen.getByRole("heading", { name: "Tokyo" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Stop the journey" })).toBeNull();
  cleanup();

  // React also writes the caught error to the console
  vi.spyOn(console, "error").mockImplementation(() => {});
  device.draws3D = true;
  device.breaks = true;
  open();
  await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Stop the journey" })).toBeNull());
  await userEvent.click(screen.getByRole("button", { name: "Next city" }));
  expect(screen.getByRole("heading", { name: "Sydney" })).toBeTruthy();
  vi.restoreAllMocks();
});
