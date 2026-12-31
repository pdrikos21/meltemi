import type { ReactNode } from "react";
import { Photo } from "../art/Photo";

/** The wide picture at the top of the start page. The dark side keeps the white text readable on any photo. */
export function Hero({ children }: { children: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-deep text-white">
      <Photo name="hero" wide className="slow-zoom" />
      <div className="absolute inset-0 bg-linear-to-r from-deep/85 via-deep/60 to-deep/40 sm:via-deep/50 sm:to-transparent" />
      <div className="appear relative mx-auto max-w-7xl px-4 pt-14 pb-32 sm:px-6 sm:pt-20 sm:pb-56">{children}</div>
    </section>
  );
}
