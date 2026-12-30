import type { ReactNode } from "react";
import { DestinationArt } from "../art/DestinationArt";
import { HeroArt } from "../art/HeroArt";
import { Photo } from "../art/Photo";
import { t } from "../language";
import { Logo } from "./Logo";
import { useTitle } from "./Page";

type Props = {
  title: string;
  intro?: string;
  /** the airport in the picture, or nothing for the wing over the Aegean */
  airport?: string;
  children: ReactNode;
};

/** A form with a picture beside it. A phone shows only the form. */
export function FormPage({ title, intro, airport, children }: Props) {
  useTitle(title);
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <div className="appear grid overflow-hidden rounded-3xl bg-white shadow-xl shadow-aegean/15 lg:grid-cols-[1fr_26rem]">
        <div className="p-6 sm:p-10">
          <h1 className="text-4xl font-bold tracking-tight text-balance">{title}</h1>
          {intro && <p className="mt-3 max-w-lg text-lg text-deep/75">{intro}</p>}
          <div className="mt-8 max-w-lg">{children}</div>
        </div>
        <div aria-hidden="true" className="relative min-h-full overflow-hidden bg-deep text-white max-lg:hidden">
          <Photo name={airport || "hero"}>{airport ? <DestinationArt airport={airport} /> : <HeroArt />}</Photo>
          <div className="absolute inset-0 bg-linear-to-t from-deep/80 via-deep/10 to-transparent" />
          <div className="absolute inset-x-8 bottom-8">
            <Logo />
            <p className="mt-3 text-2xl font-bold tracking-tight">{t("One seat. One passenger.")}</p>
          </div>
        </div>
      </div>
    </main>
  );
}
