import { Suspense, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigationType } from "react-router";
import { SignOutContext, useAccount, useSignOutToStart } from "../account";
import type { Account } from "../api";
import { DEMO, DemoStrip } from "../demoMode";
import { t, type Words, words } from "../language";
import { HeldSeats } from "../pages/bookings/HeldSeats";
import { AccountMenu } from "./AccountMenu";
import { ButtonLink } from "./Button";
import { LanguageSwitch } from "./LanguageSwitch";
import { Logo } from "./Logo";
import { Notifications } from "./Notifications";
import { Page } from "./Page";
import { Toasts } from "./Toasts";
import { WorldBanner } from "./WorldBanner";

/** Each link of the header also lights up for the screens behind it. */
type HeaderLink = { to: string; text: Words; covers: (path: string) => boolean };

const LIVE: HeaderLink = {
  to: "/live",
  text: words("Live flights"),
  covers: (path) => path === "/live" || /^\/flights\/[^/]+$/.test(path),
};

const SIMULATION: HeaderLink = {
  to: "/simulation",
  text: words("Simulation"),
  covers: (path) => path === "/simulation",
};

function linksFor(account: Account): HeaderLink[] {
  if (account.mustChangePassword) return [];
  const own = { to: "/account", text: words("Account"), covers: (path: string) => path.startsWith("/account") };
  if (account.role === "ADMIN") {
    return [
      { to: "/admin/flights", text: "Timetable", covers: (path) => path.startsWith("/admin/flights") },
      { to: "/admin/control", text: "Control room", covers: (path) => /^\/admin\/(control|gate)/.test(path) },
      { to: "/admin/users/new", text: "Add administrator", covers: (path) => path.startsWith("/admin/users") },
      own,
    ];
  }
  return [
    { to: "/", text: "Flights", covers: (path) => path === "/" || path === "/checkout" || path.endsWith("/seats") },
    { to: "/map", text: "Map", covers: (path) => path === "/map" },
    LIVE,
    { to: "/bookings", text: "My bookings", covers: (path) => path.startsWith("/bookings") || path.startsWith("/trips") },
    own,
  ];
}

/** A new screen starts at its top. The back button keeps the place where the person was. */
function useScrollToTop() {
  const { pathname, search } = useLocation();
  // The start page and the results of a search share one path
  const screen = pathname === "/" && search ? "results" : pathname;
  const navigation = useNavigationType();
  useEffect(() => {
    if (navigation !== "POP") window.scrollTo(0, 0);
  }, [screen, navigation]);
}

export function Layout() {
  useScrollToTop();
  const signOut = useSignOutToStart();
  const { pathname } = useLocation();
  const { data: account } = useAccount();
  // Nothing while nobody knows yet who is here
  const links = account ? linksFor(account) : account === null ? [LIVE, SIMULATION] : [];

  return (
    <SignOutContext value={signOut}>
      <div className="flex min-h-dvh flex-col">
        <Suspense>
          <DemoStrip />
        </Suspense>
        <header className="relative z-20 bg-white print:hidden">
          <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link
              to="/"
              className="flex min-h-11 items-center gap-3 rounded-lg text-2xl font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-aegean"
            >
              <span className="text-aegean">
                <Logo />
              </span>
              {/* The smallest phones have room only for the sign */}
              <span className="max-[24rem]:sr-only">Meltemi</span>
            </Link>
            {links.length > 0 && (
              <nav aria-label={t("Main")} className="hidden gap-10 lg:flex">
                {links.map(({ to, text, covers }) => (
                  <Link
                    key={to}
                    to={to}
                    aria-current={covers(pathname) ? "page" : undefined}
                    className="flex h-20 items-center border-b-4 border-transparent pt-1 font-medium hover:text-aegean focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-aegean aria-[current]:border-aegean aria-[current]:font-semibold"
                  >
                    {t(text)}
                  </Link>
                ))}
              </nav>
            )}
            <div className="flex items-center gap-2 sm:gap-4">
              <LanguageSwitch />
              {account?.role === "PASSENGER" && !account.mustChangePassword && <Notifications />}
              {account && (
                <AccountMenu account={account}>
                  {links.map(({ to, text, covers }) => (
                    <Link
                      key={to}
                      to={to}
                      aria-current={covers(pathname) ? "page" : undefined}
                      className="flex min-h-11 items-center rounded-lg px-3 font-medium hover:bg-foam aria-[current]:text-aegean"
                    >
                      {t(text)}
                    </Link>
                  ))}
                </AccountMenu>
              )}
              {account === null && <ButtonLink to="/login">{t("Sign in")}</ButtonLink>}
            </div>
          </div>
        </header>
        <WorldBanner />
        <Toasts />
        {/* Most screens arrive with their first visit */}
        <Suspense
          fallback={
            <Page title={t("One moment")}>
              <p>{t("Loading this page...")}</p>
            </Page>
          }
        >
          <Outlet />
        </Suspense>
        {account?.role === "PASSENGER" && !account.mustChangePassword && <HeldSeats />}
        <footer className="mx-auto flex w-full max-w-7xl flex-wrap gap-x-6 px-4 pb-6 text-sm sm:px-6 print:hidden">
          <Link to="/live" className="inline-flex min-h-11 items-center underline underline-offset-4">
            {t("Live flights")}
          </Link>
          <Link to="/simulation" className="inline-flex min-h-11 items-center underline underline-offset-4">
            {t("Simulation")}
          </Link>
          <Link to="/status" className="inline-flex min-h-11 items-center underline underline-offset-4">
            {DEMO ? t("About this demo") : t("System status")}
          </Link>
          <Link to="/credits" className="inline-flex min-h-11 items-center underline underline-offset-4">
            {t("Photo credits")}
          </Link>
        </footer>
      </div>
    </SignOutContext>
  );
}
