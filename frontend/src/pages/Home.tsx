import type { Account } from "../api";
import { ButtonLink } from "../components/Button";
import { Hero } from "../components/Hero";
import { Notice } from "../components/Notice";
import { Page, useTitle } from "../components/Page";
import { Explore } from "./Explore";
import { Search } from "./Search";

/** What a visitor sees first. */
function Welcome() {
  useTitle("Fly the Aegean");
  return (
    <main className="flex-1 pb-16">
      <Hero>
        <h1 className="max-w-3xl text-5xl font-bold tracking-tight text-balance sm:text-7xl">
          One seat. One passenger.
        </h1>
        <p className="mt-5 max-w-xl text-xl">
          Pick your exact seat and it is yours. Meltemi never sells the same one twice.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink to="/register">Create account</ButtonLink>
          <ButtonLink to="/login" secondary>
            I have an account
          </ButtonLink>
        </div>
      </Hero>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Explore signedIn={false} />
      </div>
    </main>
  );
}

export function Home({ account }: { account: Account | null }) {
  if (!account) return <Welcome />;
  if (account.role === "PASSENGER") return <Search account={account} />;
  return (
    <Page title={`Welcome, ${account.fullName}`}>
      <Notice />
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/admin/flights">Manage flights</ButtonLink>
        <ButtonLink to="/admin/users/new" secondary>
          Add administrator
        </ButtonLink>
      </div>
    </Page>
  );
}
