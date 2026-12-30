import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAccount } from "../account";
import type { Account } from "../api";
import { t } from "../language";
import { Button } from "./Button";
import { Page } from "./Page";

type Props = {
  /** who may see the screen */
  allow: "everyone" | "visitors" | "signed-in" | "passenger" | "admin";
  children: (account: Account | null) => ReactNode;
};

/** Sends people to the screen that they can use. The API makes the same checks for the data. */
export function Guard({ allow, children }: Props) {
  const account = useAccount();
  const location = useLocation();

  if (account.isPending) {
    return (
      <Page title={t("One moment")}>
        <p>{t("Checking your account...")}</p>
      </Page>
    );
  }
  // When only a later refresh fails, the page stays as it is
  if (account.data === undefined) {
    return (
      <Page title={t("Meltemi did not answer")}>
        <p className="mb-5">{t("Check your connection and try again.")}</p>
        <Button onClick={() => account.refetch()} disabled={account.isFetching}>
          {t("Try again")}
        </Button>
      </Page>
    );
  }
  // Signing in continues where the person was going
  if (account.data && allow === "visitors") {
    const { from } = (location.state ?? {}) as { from?: string };
    return <Navigate to={from ?? "/"} replace />;
  }
  if (!account.data && allow !== "everyone" && allow !== "visitors") {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  // A temporary password opens only the screen that replaces it
  if (account.data?.mustChangePassword && allow !== "signed-in") return <Navigate to="/change-password" replace />;
  if (account.data?.role !== "ADMIN" && allow === "admin") return <Navigate to="/" replace />;
  if (account.data?.role !== "PASSENGER" && allow === "passenger") return <Navigate to="/" replace />;
  return children(account.data);
}
