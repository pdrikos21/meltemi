import type { ComponentProps, ReactNode } from "react";
import { Link } from "react-router";

const BASE =
  "inline-flex min-h-12 items-center justify-center gap-3 rounded-xl px-6 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean disabled:opacity-60";
const PRIMARY = `${BASE} bg-aegean text-white hover:bg-deep`;
const SECONDARY = `${BASE} border border-aegean bg-white text-aegean hover:bg-foam`;
const DANGER = `${BASE} bg-red-700 text-white hover:bg-red-800`;

type ButtonProps = ComponentProps<"button"> & { danger?: boolean; secondary?: boolean };

export function Button({ danger, secondary, ...props }: ButtonProps) {
  return <button type="button" {...props} className={danger ? DANGER : secondary ? SECONDARY : PRIMARY} />;
}

type ButtonLinkProps = {
  to: string;
  secondary?: boolean;
  /** what screen readers say, when many links on a page have the same text */
  label?: string;
  children: ReactNode;
};

export function ButtonLink({ to, secondary, label, children }: ButtonLinkProps) {
  return (
    <Link to={to} aria-label={label} className={secondary ? SECONDARY : PRIMARY}>
      {children}
    </Link>
  );
}
