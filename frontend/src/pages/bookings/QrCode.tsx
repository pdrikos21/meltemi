import { encode } from "uqr";

/** The page that opens when somebody scans the ticket. */
export const checkAddress = (boardingToken: string) =>
  `${window.location.origin}${import.meta.env.BASE_URL}check/${boardingToken}`;

/** Rows of dark and light squares. Level M still reads with a fold or a fingerprint on it. */
export const qrSquares = (text: string): boolean[][] => encode(text, { ecc: "M", border: 0 }).data;

export function QrCode({ text, label }: { text: string; label: string }) {
  const rows = qrSquares(text);
  const path = rows
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")))
    .join("");
  return (
    // Scanners need the empty edge of four squares
    <svg viewBox={`-4 -4 ${rows.length + 8} ${rows.length + 8}`} role="img" aria-label={label} className="w-full rounded-xl bg-white">
      <path d={path} fill="#07163d" shapeRendering="crispEdges" />
    </svg>
  );
}
