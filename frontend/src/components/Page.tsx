import { type ReactNode, useEffect } from "react";

/** The common shape of every screen: a blue heading and a white card that starts inside it. */
export function Page({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | Meltemi`;
  }, [title]);

  return (
    <>
      <div className="bg-aegean text-white">
        <div className="mx-auto max-w-3xl px-6 pt-10 pb-20">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{title}</h1>
          {intro && <p className="mt-4 max-w-xl text-lg text-white/85">{intro}</p>}
        </div>
      </div>
      <main className="mx-auto -mt-10 w-full max-w-3xl flex-1 px-6 pb-16">
        <div className="rounded-xl border border-line bg-white p-6">{children}</div>
      </main>
    </>
  );
}
