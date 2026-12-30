import { useLocation } from "react-router";
import { t, type Words } from "../language";

/** Good news from the previous screen, for example that the password was changed. */
export function Notice() {
  const notice = (useLocation().state as { notice?: Words } | null)?.notice;
  if (!notice) return null;
  return (
    <p role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
      {t(notice)}
    </p>
  );
}
