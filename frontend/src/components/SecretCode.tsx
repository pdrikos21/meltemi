import { useState } from "react";
import { t } from "../language";
import { Button } from "./Button";

/** A code that appears only once, with a button that copies it. */
export function SecretCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // The browser may refuse; the code is on the screen, so people can still select it
      setCopied(false);
    }
  }

  return (
    <div className="grid gap-3">
      <p className="rounded-lg border border-line bg-foam px-4 py-5 text-center font-mono text-2xl font-semibold tracking-widest break-all select-all">
        {code}
      </p>
      <div>
        <Button onClick={copy}>{copied ? t("Copied") : t("Copy code")}</Button>
      </div>
    </div>
  );
}
