import { t, type Words } from "../language";

/** A problem with the whole form. Screen readers announce it as soon as it appears. */
export function FormMessage({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
      {/* The forms keep the English text. A text that is translated already stays as it is */}
      {t(children as Words)}
    </p>
  );
}
