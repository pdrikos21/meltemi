import { failureMessage } from "../formErrors";
import { Button } from "./Button";

/** Data that could not be loaded, with a way to try again. */
export function Problem({ error, retry, busy }: { error: unknown; retry: () => void; busy: boolean }) {
  return (
    <div role="alert">
      <p className="mb-5 text-red-700">{failureMessage(error)}</p>
      <Button onClick={retry} disabled={busy}>
        Try again
      </Button>
    </div>
  );
}
