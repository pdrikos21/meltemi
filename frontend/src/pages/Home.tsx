import { lazy, Suspense } from "react";
import type { Account } from "../api";
import { ButtonLink } from "../components/Button";
import { Hero } from "../components/Hero";
import { Page, useTitle } from "../components/Page";
import { DEMO } from "../demoMode";
import { t } from "../language";
import { Explore } from "./Explore";
import { EarthNow } from "./globe/EarthNow";
import { Search } from "./Search";

const Dashboard = lazy(async () => ({ default: (await import("./admin/Dashboard")).Dashboard }));

/** What a visitor sees first. */
function Welcome() {
  useTitle(t("Fly the Aegean"));
  return (
    <main className="flex-1 pb-16">
      <Hero>
        <h1 className="max-w-3xl text-5xl font-bold tracking-tight text-balance sm:text-7xl">
          {t("One seat. One passenger.")}
        </h1>
        <p className="mt-5 max-w-xl text-xl">
          {t("Pick your exact seat and it is yours. Meltemi never sells the same one twice.")}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {DEMO && <ButtonLink to="/login">{t("Look around without an account")}</ButtonLink>}
          <ButtonLink to="/register" secondary={DEMO}>
            {t("Create account")}
          </ButtonLink>
          {!DEMO && (
            <ButtonLink to="/login" secondary>
              {t("I have an account")}
            </ButtonLink>
          )}
        </div>
      </Hero>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <EarthNow signedIn={false} />
        <Explore signedIn={false} />
      </div>
    </main>
  );
}

export function Home({ account }: { account: Account | null }) {
  if (!account) return <Welcome />;
  if (account.role === "PASSENGER") return <Search account={account} />;
  return (
    <Suspense
      fallback={
        <Page title={t("One moment")}>
          <p>{t("Loading this page...")}</p>
        </Page>
      }
    >
      <Dashboard account={account} />
    </Suspense>
  );
}
