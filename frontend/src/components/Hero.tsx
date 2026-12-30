import type { ReactNode } from "react";
import { HeroArt } from "../art/HeroArt";
import { Photo } from "../art/Photo";

/** The wide picture at the top of the start page. The dark side keeps the white text readable on any photo. */
export function Hero({ children }: { children: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-deep text-white">
      <Photo name="hero" className="slow-zoom">
        <HeroArt />
      </Photo>
      <div className="absolute inset-0 bg-linear-to-r from-deep/75 via-deep/15 to-transparent" />
      <div className="appear relative mx-auto max-w-7xl px-4 pt-14 pb-32 sm:px-6 sm:pt-20 sm:pb-56">{children}</div>
    </section>
  );
}
