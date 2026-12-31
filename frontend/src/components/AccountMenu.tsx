import { ChevronDown, LockKeyhole, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useSignOut } from "../account";
import type { Account } from "../api";
import { t } from "../language";
import { useMenu } from "./useMenu";

const ITEM =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left font-medium hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean disabled:opacity-60";

const words = (name: string) => name.trim().split(/\s+/);

export const firstName = (name: string) => words(name)[0] ?? "";

/** Maria Papadaki becomes MP. */
export function initials(name: string): string {
  const all = words(name);
  return [all[0], all.length > 1 ? all.at(-1) : ""].map((word) => word?.charAt(0).toUpperCase()).join("");
}

function SignOut() {
  const leave = useSignOut();
  return (
    <button type="button" onClick={() => leave.mutate()} disabled={leave.isPending} className={ITEM}>
      <LogOut className="size-5" aria-hidden="true" />
      {leave.isError ? t("Sign out failed, try again") : t("Sign out")}
    </button>
  );
}

/** @param children the links of the header, which a phone shows only in here */
export function AccountMenu({ account, children }: { account: Account; children: ReactNode }) {
  const { open, setOpen, box, button } = useMenu();

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 items-center gap-3 rounded-full pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean"
      >
        <span className="sr-only">{t("Menu of {{name}}", { name: account.fullName })}</span>
        <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-sky-300 font-bold">
          {initials(account.fullName)}
        </span>
        <span aria-hidden="true" className="hidden max-w-32 truncate font-medium sm:inline">{firstName(account.fullName)}</span>
        <ChevronDown className={`size-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="appear absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-line bg-white p-2 shadow-xl shadow-deep/15">
          <p className="truncate px-3 pt-2 font-semibold">{account.fullName}</p>
          <p className="mb-2 truncate px-3 pb-2 text-sm text-deep/75">{account.email}</p>
          <div className="border-t border-line pt-2 lg:hidden">{children}</div>
          <div className="border-t border-line pt-2">
            <Link to="/change-password" className={ITEM}>
              <LockKeyhole className="size-5" aria-hidden="true" />
              {t("Change password")}
            </Link>
            <SignOut />
          </div>
        </div>
      )}
    </div>
  );
}
