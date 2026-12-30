import { useMutation } from "@tanstack/react-query";
import { ChevronDown, LockKeyhole, LogOut } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useSetAccount } from "../account";
import { type Account, signOut } from "../api";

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
    <button type="button" onClick={() => leave.mutate()} disabled={leave.isPending} className={ITEM}>
      <LogOut className="size-5" aria-hidden="true" />
      {leave.isError ? "Sign out failed, try again" : "Sign out"}
    </button>
  );
}

/** @param children the links of the header, which a phone shows only in here */
export function AccountMenu({ account, children }: { account: Account; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { key } = useLocation();

  // Every navigation closes the menu, also the one from its own links
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-label={`Menu of ${account.fullName}`}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 items-center gap-3 rounded-full pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean"
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-sky-300 font-bold">
          {initials(account.fullName)}
        </span>
        <span className="hidden max-w-32 truncate font-medium sm:inline">{firstName(account.fullName)}</span>
        <ChevronDown className={`size-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="appear absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-line bg-white p-2 shadow-xl shadow-deep/15">
          <p className="truncate px-3 pt-2 font-semibold">{account.fullName}</p>
          <p className="mb-2 truncate px-3 pb-2 text-sm text-deep/75">{account.email}</p>
          <div className="border-t border-line pt-2 md:hidden">{children}</div>
          <div className="border-t border-line pt-2">
            <Link to="/change-password" className={ITEM}>
              <LockKeyhole className="size-5" aria-hidden="true" />
              Change password
            </Link>
            <SignOut />
          </div>
        </div>
      )}
    </div>
  );
}
