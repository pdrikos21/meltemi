/** A tick that draws itself, for the moment after the payment. */
export function Success({ text }: { text: string }) {
  return (
    <p role="status" className="appear mb-6 flex items-center gap-4 text-xl font-semibold text-emerald-900 print:hidden">
      <svg viewBox="0 0 48 48" className="size-14 shrink-0" fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="22" fill="#d1fae5" />
        <path
          d="M14 25l7 7 14-15"
          pathLength={1}
          strokeDasharray="1"
          stroke="#047857"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="draw-tick"
        />
      </svg>
      {text}
    </p>
  );
}
