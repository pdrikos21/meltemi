import {
  AtSign, ChevronRight, Eye, EyeOff, LockKeyhole, LogOut, type LucideIcon, Mail, ShieldCheck, Trash2, UserRound,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link, Navigate } from "react-router";
import { useSignOut } from "../account";
import type { Account } from "../api";
import { HeroArt } from "../art/HeroArt";
import { Photo } from "../art/Photo";
import { initials } from "../components/AccountMenu";
import { FormMessage } from "../components/FormMessage";
import { useTitle } from "../components/Page";
import { t } from "../language";

/** maria@example.com becomes m****@example.com with round dots, for people who show their screen to others. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return `${email.slice(0, 1)}${"\u2022".repeat(4)}${email.slice(at)}`;
}

function Card({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <section className="appear-later rounded-2xl bg-white p-6 shadow-lg shadow-aegean/10 sm:p-8">
      <h2 className="flex items-center gap-4 border-b border-line pb-5 text-2xl font-bold tracking-tight">
        <Icon className="size-8" strokeWidth={1.75} aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Detail({ label, icon: Icon, children }: { label: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
      <dt className="flex items-center gap-4">
        <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
        {label}
      </dt>
      <dd className="flex items-center font-semibold break-all">{children}</dd>
    </div>
  );
}

function Email({ email }: { email: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <>
      {visible ? email : <span aria-label={t("Hidden")}>{maskEmail(email)}</span>}
      <button
        type="button"
        aria-label={t("Show email")}
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
        className="-mr-3 flex size-11 items-center justify-center rounded-xl text-deep/75 hover:text-aegean focus-visible:outline-2 focus-visible:outline-aegean"
      >
        <Icon className="size-5" aria-hidden="true" />
      </button>
    </>
  );
}

const ACTION =
  "group flex min-h-16 w-full items-center gap-4 text-left font-medium hover:text-aegean focus-visible:outline-2 focus-visible:outline-aegean disabled:opacity-60";

function ActionText({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <>
      <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-5 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
    </>
  );
}

export function AccountPage({ account }: { account: Account }) {
  const signOut = useSignOut();
  useTitle(t("Your account"));
  if (account.mustChangePassword) return <Navigate to="/change-password" replace />;
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t("Your account")}</h1>
      <div className="appear mt-8 overflow-hidden rounded-2xl bg-white shadow-lg shadow-aegean/10">
        <div className="relative h-44 overflow-hidden sm:h-64">
          <Photo name="hero" className="slow-zoom">
            <HeroArt />
          </Photo>
        </div>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3 px-6 pb-6 sm:px-8">
          <span
            aria-hidden="true"
            className="relative -mt-14 flex size-28 items-center justify-center rounded-full border-6 border-white bg-sky-300 text-4xl font-bold sm:size-36 sm:text-5xl"
          >
            {initials(account.fullName)}
          </span>
          <div className="pb-1 sm:pb-3">
            <p className="text-3xl font-bold tracking-tight wrap-anywhere">{account.fullName}</p>
            <p className="text-lg text-deep/75">{account.username ? `@${account.username}` : t("Administrator")}</p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Card title={t("Personal details")} icon={UserRound}>
          <dl className="-mb-3 divide-y divide-line">
            <Detail label={t("Name")} icon={UserRound}>
              {account.fullName}
            </Detail>
            <Detail label={t("Email")} icon={Mail}>
              <Email email={account.email} />
            </Detail>
            {account.username && (
              <Detail label={t("Username")} icon={AtSign}>
                {account.username}
              </Detail>
            )}
          </dl>
        </Card>
        <Card title={t("Security")} icon={ShieldCheck}>
          <ul className="-mb-3 divide-y divide-line">
            <li>
              <Link to="/change-password" className={ACTION}>
                <ActionText icon={LockKeyhole}>{t("Change password")}</ActionText>
              </Link>
            </li>
            <li>
              <button type="button" onClick={() => signOut.mutate()} disabled={signOut.isPending} className={ACTION}>
                <ActionText icon={LogOut}>{t("Sign out")}</ActionText>
              </button>
            </li>
            {/* Administrators have no passport, so they could not open the account again */}
            {account.role === "PASSENGER" && (
              <li>
                <Link to="/account/deactivate" className={`${ACTION} text-red-700 hover:text-red-900`}>
                  <ActionText icon={Trash2}>{t("Deactivate account")}</ActionText>
                </Link>
              </li>
            )}
          </ul>
          {signOut.isError && (
            <div className="mt-6">
              <FormMessage>{t("You are still signed in. Try to sign out again.")}</FormMessage>
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
