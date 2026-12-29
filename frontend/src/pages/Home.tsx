import type { Account } from "../api";
import { ButtonLink } from "../components/Button";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";

export function Home({ account }: { account: Account | null }) {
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
      <Notice />
      {account.role === "ADMIN" ? (
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/admin/flights">Manage flights</ButtonLink>
          <ButtonLink to="/admin/users/new" secondary>
            Add administrator
          </ButtonLink>
        </div>
      ) : (
        <p>Flight search is not open yet.</p>
      )}
    </Page>
  );
}
