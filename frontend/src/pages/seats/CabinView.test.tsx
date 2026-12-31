import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Seat } from "../../api";
import { CabinView } from "./CabinView";

const device = vi.hoisted(() => ({ draws3D: true, breaks: false }));

// jsdom has no graphics card, so these tests check who gets which cabin and not what it looks like
vi.mock("./cabinChoice", async (original) => ({
  ...(await original<typeof import("./cabinChoice")>()),
  canDraw3D: () => device.draws3D,
}));
vi.mock("./cabin3d/Cabin3D", () => ({
  Cabin3D: () => {
    if (device.breaks) throw new Error("No picture today");
    return <p>The 3D cabin</p>;
  },
}));

const seats: Seat[] = ["1A", "1B", "1C", "1D", "1E", "1F"].map((number) => ({ number, status: "FREE" }));
const open = () => render(<CabinView live seats={seats} priceCents={6_900} busySeat={undefined} departure="2027-08-13T10:00:00" onChoose={() => {}} onLook={() => {}} />);

beforeEach(() => {
  device.draws3D = true;
  device.breaks = false;
  localStorage.clear();
  // A phone, where the flat map comes first
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("a passenger changes to the 3D cabin, and the next flight opens the same way", async () => {
  const user = userEvent.setup();
  open();
  expect(screen.getByRole("grid")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "3D" }));
  expect(await screen.findByText("The 3D cabin")).toBeTruthy();

  cleanup();
  open();
  expect(await screen.findByText("The 3D cabin")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "2D" }));
  expect(screen.getByRole("grid")).toBeTruthy();
});

test("a wide screen starts in 3D", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  open();
  expect(await screen.findByText("The 3D cabin")).toBeTruthy();
});

test("a device that cannot draw it never hears about a 3D cabin", () => {
  device.draws3D = false;
  localStorage.setItem("meltemi.cabin", "3D");
  open();
  expect(screen.getByRole("grid")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "3D" })).toBeNull();
});

test("when the 3D cabin breaks, the flat map takes its place", async () => {
  // React also writes the caught error to the console
  vi.spyOn(console, "error").mockImplementation(() => {});
  device.breaks = true;
  localStorage.setItem("meltemi.cabin", "3D");
  open();
  expect(await screen.findByRole("grid")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain("could not draw the 3D cabin");
  expect(screen.queryByRole("button", { name: "3D" })).toBeNull();
  vi.restoreAllMocks();
});
