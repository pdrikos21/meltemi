import { Navigate } from "react-router";
import type { Account } from "../api";
import { ButtonLink } from "../components/Button";
import { Page } from "../components/Page";

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-6 py-4">
      <dt className="font-medium">{label}</dt>
      <dd className="break-all">{value}</dd>
    </div>
  );
}

export function AccountPage({ account }: { account: Account }) {
  if (account.mustChangePassword) return <Navigate to="/change-password" replace />;
  return (
    <Page title="Your account">
      <dl className="-mt-4 divide-y divide-line">
        <Detail label="Name" value={account.fullName} />
        <Detail label="Email" value={account.email} />
        {account.username && <Detail label="Username" value={account.username} />}
      </dl>
      <div className="mt-4 flex flex-wrap gap-3">
        <ButtonLink to="/change-password">Change password</ButtonLink>
        {/* Administrators have no passport, so they could not open the account again */}
        {account.role === "PASSENGER" && (
          <ButtonLink to="/account/deactivate" secondary>
            Deactivate account
          </ButtonLink>
        )}
      </div>
    </Page>
  );
}
