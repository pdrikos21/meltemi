import { type ReactNode, useEffect } from "react";

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Meltemi`;
  }, [title]);
}

/** The common shape of the simple screens: a large heading and a white card. */
export function Page({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  useTitle(title);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16 sm:px-6 sm:pt-14">
      <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">{title}</h1>
      {intro && <p className="mt-3 max-w-xl text-lg text-deep/75">{intro}</p>}
      <div className="appear mt-8 rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10">{children}</div>
    </main>
  );
}
