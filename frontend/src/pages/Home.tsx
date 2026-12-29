import { useLocation } from "react-router";
import type { Account } from "../api";
import { ButtonLink } from "../components/Button";
import { Page } from "../components/Page";

export function Home({ account }: { account: Account | null }) {
  const notice = (useLocation().state as { notice?: string } | null)?.notice;

  if (!account) {
    return (
      <Page
        title="One seat. One passenger."
        intro="Pick your exact seat and it is yours. Meltemi never sells the same one twice."
      >
        <p className="mb-5">You need an account to search and book flights.</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/register">Create account</ButtonLink>
          <ButtonLink to="/login" secondary>
            Sign in
          </ButtonLink>
        </div>
      </Page>
    );
  }
  return (
    <Page title={`Welcome, ${account.fullName}`}>
      {notice && (
        <p role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
          {notice}
        </p>
      )}
      <p className="mb-5">
        {account.role === "ADMIN" ? "Flight management is not open yet." : "Flight search is not open yet."}
      </p>
      <ButtonLink to="/change-password" secondary>
        Change password
      </ButtonLink>
    </Page>
  );
}
