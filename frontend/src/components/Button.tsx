import type { ComponentProps } from "react";
import { Link } from "react-router";

const BASE =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-5 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean disabled:opacity-60";
const PRIMARY = `${BASE} bg-aegean text-white hover:bg-deep`;
const SECONDARY = `${BASE} border border-aegean text-aegean hover:bg-foam`;

export function Button(props: ComponentProps<"button">) {
  return <button type="button" {...props} className={PRIMARY} />;
}

export function ButtonLink({ to, secondary, children }: { to: string; secondary?: boolean; children: string }) {
  return (
    <Link to={to} className={secondary ? SECONDARY : PRIMARY}>
      {children}
    </Link>
  );
}
