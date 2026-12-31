import { useSearchParams } from "react-router";
import { useAirports } from "../airports";
import type { Account, FlightSearch } from "../api";
import { firstName } from "../components/AccountMenu";
import { Hero } from "../components/Hero";
import { useTitle } from "../components/Page";
import { Problem } from "../components/Problem";
import { t } from "../language";
import { Explore } from "./Explore";
import { EarthNow } from "./globe/EarthNow";
import { ResultsPage } from "./results/ResultsPage";
import { SearchBar } from "./SearchBar";
import { searchParams, searchSchema } from "./searchRules";
import { useDay } from "../world";

type FormProps = { values: FlightSearch; onSearch: (search: FlightSearch) => void };

/** The search bar, together with the time before the list of airports arrives. */
function SearchForm({ values, onSearch }: FormProps) {
  const airports = useAirports();
  if (airports.isSuccess) return <SearchBar airports={airports.data} values={values} onSearch={onSearch} />;
  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl shadow-aegean/15">
      {airports.isError ? (
        <Problem error={airports.error} retry={() => airports.refetch()} busy={airports.isFetching} />
      ) : (
        <p>{t("Loading airports...")}</p>
      )}
    </div>
  );
}

function StartPage({ account, values, onSearch }: FormProps & { account: Account }) {
  useTitle(t("Flights"));
  return (
    <main className="flex-1 pb-16">
      <Hero>
        <p className="text-xl font-medium">{t("Welcome back, {{name}}", { name: firstName(account.fullName) })}</p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-7xl">{t("Where to next?")}</h1>
      </Hero>
      <div className="relative mx-auto -mt-20 max-w-7xl px-4 sm:-mt-24 sm:px-6">
        <div className="appear-later">
          <SearchForm values={values} onSearch={onSearch} />
        </div>
        <Explore signedIn />
        <EarthNow signedIn />
      </div>
    </main>
  );
}

export function Search({ account }: { account: Account }) {
  // The search lives in the address, so the back button and shared links work
  const [params, setParams] = useSearchParams();
  const day = useDay();
  const values = {
    from: params.get("from") ?? "ATH",
    to: params.get("to") ?? "",
    date: params.get("date") ?? day(1),
    back: params.get("back") ?? "",
  };
  const search = searchSchema.safeParse(values);
  if (!search.success) return <StartPage account={account} values={values} onSearch={(form) => setParams(searchParams(form))} />;
  return (
    <ResultsPage search={search.data}>
      {(close) => (
        <SearchForm
          values={search.data}
          onSearch={(form) => {
            setParams(searchParams(form));
            close();
            // On a phone the form is below the banner, and the new route is shown there
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
    </ResultsPage>
  );
}
