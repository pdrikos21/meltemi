const CURVE = "M12 52Q200 -28 388 52";

/** A plane that flies from one airport to the other: once for a new route, and again while the search is running. */
export function RouteFlight({ from, to, searching }: { from: string; to: string; searching: boolean }) {
  const repeat = searching ? "again" : "";
  return (
    <svg viewBox="0 0 400 78" className="mt-4 w-full max-w-sm overflow-visible" aria-hidden="true">
      <path d={CURVE} fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
      <path d={CURVE} pathLength={1} fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="1" className={`draw-route ${repeat}`} />
      <g fill="#fff" fontSize="14" fontWeight="600">
        <circle cx="12" cy="52" r="5" />
        <circle cx="388" cy="52" r="5" />
        <text x="6" y="76">
          {from}
        </text>
        <text x="394" y="76" textAnchor="end">
          {to}
        </text>
      </g>
      {/* The nose of the plane points to the right, and the curve turns it */}
      <path
        d="M15 0c0-2-3-3-6-3H4L-3-13h-4l3 10h-6l-3-4h-3l2 7-2 7h3l3-4h6l-3 10h4L4 3h5c3 0 6-1 6-3z"
        fill="#fff"
        className={`fly-route ${repeat}`}
        style={{ offsetPath: `path("${CURVE}")`, offsetDistance: "95%", offsetRotate: "auto" }}
      />
    </svg>
  );
}
