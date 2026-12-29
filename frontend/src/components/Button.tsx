import type { ComponentProps } from "react";
import { Link } from "react-router";

const BASE =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-5 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean disabled:opacity-60";
const PRIMARY = `${BASE} bg-aegean text-white hover:bg-deep`;
const SECONDARY = `${BASE} border border-aegean text-aegean hover:bg-foam`;
const DANGER = `${BASE} bg-red-700 text-white hover:bg-red-800`;

type ButtonProps = ComponentProps<"button"> & { danger?: boolean; secondary?: boolean };

export function Button({ danger, secondary, ...props }: ButtonProps) {
  return <button type="button" {...props} className={danger ? DANGER : secondary ? SECONDARY : PRIMARY} />;
}

export function ButtonLink({ to, secondary, children }: { to: string; secondary?: boolean; children: string }) {
  return (
    <Link to={to} className={secondary ? SECONDARY : PRIMARY}>
      {children}
    </Link>
  );
}
