import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate, useNavigationType } from "react-router";
import { useAccount, useSetAccount } from "../account";
import { signOut } from "../api";

const NAV_ITEM =
  "inline-flex min-h-11 items-center rounded-lg px-3 font-medium hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60";

function SignOut() {
  const setAccount = useSetAccount();
  const navigate = useNavigate();
  const leave = useMutation({
    mutationFn: signOut,
    onSuccess: async () => {
      await navigate("/");
      setAccount(null);
    },
  });
  return (
    <button type="button" onClick={() => leave.mutate()} disabled={leave.isPending} className={NAV_ITEM}>
      {leave.isError ? "Sign out failed, try again" : "Sign out"}
    </button>
  );
}

/** A new screen starts at its top. The back button keeps the place where the person was. */
function useScrollToTop() {
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  useEffect(() => {
    if (navigation !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigation]);
}

export function Layout() {
  useScrollToTop();
  const { data: account } = useAccount();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-aegean text-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 px-6 pt-4">
          <Link to="/" className="flex min-h-11 items-center gap-3 text-xl font-semibold">
            <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
              <path
                d="M4 12h16a3.5 3.5 0 1 0-3.5-3.5M4 17h23M4 22h13a3 3 0 1 1-3 3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            {/* On a phone the three links of a passenger need the room of the name */}
            <span className={account?.role === "PASSENGER" ? "sr-only sm:not-sr-only" : ""}>Meltemi</span>
          </Link>
          <nav aria-label="Account" className="-mr-3 flex">
            {account && (
              <>
                {account.role === "PASSENGER" && (
                  <Link to="/bookings" className={NAV_ITEM}>
                    Bookings
                  </Link>
                )}
                <Link to="/account" className={NAV_ITEM}>
                  Account
                </Link>
                <SignOut />
              </>
            )}
            {account === null && (
              <Link to="/login" className={NAV_ITEM}>
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <Outlet />
      <footer className="mx-auto w-full max-w-3xl px-6 pb-6 text-sm">
        <Link to="/status" className="inline-flex min-h-11 items-center underline underline-offset-4">
          System status
        </Link>
      </footer>
    </div>
  );
}
