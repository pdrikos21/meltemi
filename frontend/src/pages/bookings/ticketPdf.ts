import boldFont from "@expo-google-fonts/commissioner/700Bold/Commissioner_700Bold.ttf?url";
import regularFont from "@expo-google-fonts/commissioner/400Regular/Commissioner_400Regular.ttf?url";
import type { jsPDF } from "jspdf";
import type { Booking } from "../../api";
import { dayOf, formatDay, formatDuration, formatPrice, landingDay, timeOf } from "../../format";
import { t } from "../../language";
import { checkAddress, qrSquares } from "./QrCode";

const AEGEAN = "#0a50f0";
const DEEP = "#07163d";
const GREY = "#53627f";
const LINE = "#c5d3e8";

// The ticket on an A4 page, in millimetres
const LEFT = 15;
const TOP = 20;
const WIDTH = 180;
const HEIGHT = 92;
const HEADER = 16;
const STUB = LEFT + 128;

/** Our own font, because the fonts that every PDF reader has cannot write Greek names. */
async function addFont(pdf: jsPDF, url: string, style: "normal" | "bold") {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`No font at ${url}`);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  pdf.addFileToVFS(`${style}.ttf`, btoa(binary));
  pdf.addFont(`${style}.ttf`, "Commissioner", style);
}

function drawLogo(pdf: jsPDF) {
  const scale: [number, number] = [0.24, 0.24];
  const gust = (x: number, y: number, curves: number[][]) =>
    pdf.lines(curves, LEFT + 6 + x * scale[0], TOP + 4.200 + y * scale[1], scale, "F", true);
  pdf.setFillColor("#ffffff");
  gust(12, 11, [[8, -8, 20, -3, 34, -10], [-3, 9, -14, 12, -23, 11], [-5, -0.5, -8, -1.5, -11, -1]]);
  gust(6, 21, [[8, -8, 21, -3, 35, -10], [-3, 9, -14, 12, -23, 11], [-5, -0.5, -9, -1.5, -12, -1]]);
  gust(1, 31, [[8, -8, 20, -3, 33, -10], [-3, 9, -13, 12, -22, 11], [-4, -0.5, -8, -1.5, -11, -1]]);
}

/** Draws the same ticket as the screen. Every word stays text, so it can be searched and read aloud. */
function drawTicket(pdf: jsPDF, booking: Booking, city: (code: string) => string) {
  const write = (
    text: string, x: number, y: number, size: number, color = DEEP, style: "normal" | "bold" = "normal",
    align: "left" | "right" | "center" = "left",
  ) => {
    pdf.setFont("Commissioner", style).setFontSize(size).setTextColor(color);
    pdf.text(text, x, y, { align });
  };
  /** A small label with its value. A long value gets smaller letters instead of leaving its place. */
  const detail = (label: string, value: string, x: number, y: number, width: number) => {
    write(label, x, y, 8, GREY);
    pdf.setFont("Commissioner", "bold").setFontSize(11);
    write(value, x, y + 5, Math.max(5, Math.min(11, (11 * width) / pdf.getTextWidth(value))), DEEP, "bold");
  };

  // The paper with its blue top
  pdf.setFillColor(AEGEAN).roundedRect(LEFT, TOP, WIDTH, HEIGHT, 4, 4, "F");
  pdf.setFillColor("#ffffff").roundedRect(LEFT, TOP + HEADER, WIDTH, HEIGHT - HEADER, 4, 4, "F");
  pdf.rect(LEFT, TOP + HEADER, WIDTH, 6, "F");
  pdf.setDrawColor(LINE).setLineWidth(0.3).roundedRect(LEFT, TOP, WIDTH, HEIGHT, 4, 4, "S");
  drawLogo(pdf);
  write("Meltemi", LEFT + 20, TOP + 10.5, 16, "#ffffff", "bold");
  write(t("Boarding pass"), STUB - 7, TOP + 10.2, 11, "#ffffff", "normal", "right");
  write(t("Seat {{seat}}", { seat: booking.seat }), LEFT + WIDTH - 7, TOP + 10.2, 13, "#ffffff", "bold", "right");
  pdf.setLineDashPattern([1.5, 1.5], 0).line(STUB, TOP + HEADER, STUB, TOP + HEIGHT).setLineDashPattern([], 0);

  // The route
  const start = LEFT + 8;
  const end = STUB - 8;
  write(booking.origin, start, TOP + 32, 30, DEEP, "bold");
  write(booking.destination, end, TOP + 32, 30, DEEP, "bold", "right");
  write(city(booking.origin), start, TOP + 38, 10, GREY);
  write(city(booking.destination), end, TOP + 38, 10, GREY, "normal", "right");
  write(timeOf(booking.departure), start, TOP + 45, 14, DEEP, "bold");
  write(timeOf(booking.arrival), end, TOP + 45, 14, DEEP, "bold", "right");
  write(landingDay(booking.departure, booking.arrival), end, TOP + 49, 7, DEEP, "bold", "right");
  const middle = (start + end) / 2;
  pdf.setDrawColor(AEGEAN).setLineWidth(0.6).line(middle - 20, TOP + 28, middle + 20, TOP + 28);
  pdf.setFillColor(AEGEAN).circle(middle - 20, TOP + 28, 1.2, "F").circle(middle + 20, TOP + 28, 1.2, "F");
  write(formatDuration(booking.durationMinutes), middle, TOP + 34, 9, GREY, "normal", "center");

  // The details
  pdf.setDrawColor(LINE).setLineWidth(0.3).line(start, TOP + 51, end, TOP + 51);
  detail(t("Passenger"), booking.passenger, start, TOP + 58, 62);
  detail(t("Flight"), booking.flightCode, start + 70, TOP + 58, 40);
  detail(t("Date"), formatDay(dayOf(booking.departure)), start, TOP + 71, 62);
  detail(t("Passport"), t("ends in {{digits}}", { digits: booking.passportEnding }), start + 70, TOP + 71, 40);
  const paid = { price: formatPrice(booking.priceCents), card: booking.cardLast4 };
  write(t("Paid {{price}} with test card {{card}}", paid), start, TOP + 86, 8, GREY);

  // The part for the gate
  const squares = qrSquares(checkAddress(booking.boardingToken));
  const size = 38 / squares.length;
  const qrLeft = STUB + 7;
  pdf.setFillColor(DEEP);
  squares.forEach((row, y) =>
    row.forEach((dark, x) => {
      // A little larger than its place, so no light line shows between two squares
      if (dark) pdf.rect(qrLeft + x * size, TOP + HEADER + 6 + y * size, size + 0.02, size + 0.02, "F");
    }),
  );
  write(t("Booking code"), STUB + 26, TOP + 68, 8, GREY, "normal", "center");
  write(booking.code, STUB + 26, TOP + 77, 20, DEEP, "bold", "center");
  write(t("Scan to check this ticket"), STUB + 26, TOP + 86, 8, GREY, "normal", "center");

  write(t("Meltemi is a demo project. This ticket is not valid for travel."), LEFT, TOP + HEIGHT + 9, 9, GREY);
}

/** One file with a page for each ticket, so everybody can take their own. */
export async function downloadTickets(tickets: Booking[], city: (code: string) => string): Promise<void> {
  // Loaded only now, because most visits never need it
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  await Promise.all([addFont(pdf, regularFont, "normal"), addFont(pdf, boldFont, "bold")]);
  tickets.forEach((ticket, index) => {
    if (index > 0) pdf.addPage();
    drawTicket(pdf, ticket, city);
  });
  const code = tickets.map((ticket) => ticket.code).join("-");
  pdf.setProperties({ title: t("Meltemi boarding pass {{code}}", { code }) });
  const name = tickets.length === 1 ? code : `trip-${tickets[0]!.tripCode}`;
  await pdf.save(`Meltemi-${name}.pdf`, { returnPromise: true });
}
