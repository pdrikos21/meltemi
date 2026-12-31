import { expect, test } from "vitest";
import { ticketOf } from "./ticketOf";

test("a gate understands a scanned address and a typed code", () => {
  expect(ticketOf("https://meltemi.example/check/q3VbT0mZ8kXo1Yc5nR7sWg")).toBe("q3VbT0mZ8kXo1Yc5nR7sWg");
  expect(ticketOf(" http://localhost:5173/check/a_b-c/ ")).toBe("a_b-c");
  expect(ticketOf(" k7mq2x ")).toBe("k7mq2x");
  // Another QR code stays what it is, and the API does not know it
  expect(ticketOf("https://example.com/menu")).toBe("https://example.com/menu");
});
