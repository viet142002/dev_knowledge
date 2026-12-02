import { BUTTON } from "../ui";
import { endpoints } from "./endpoints";
import { ApiError } from "./httpClient";

function message(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  if (error.code === "timeout") {
    return "The server took too long to respond. If you were saving, reload before trying again: the change may have gone through.";
  }
  if (error.status === 0) return "Could not reach the server. Check your connection and try again.";
  if (error.status === 401) return "Your session has expired.";
  if (error.code === "conflict") {
    return "This article was changed somewhere else. Your text is still here: copy anything you need, then load the latest version.";
  }
  if (error.status >= 500 || error.code === "internal") return "Something went wrong. Try again.";
  return error.message;
}

export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (error === null || error === undefined) return null;
  return (
    <div role="alert" className="enter space-y-2 rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger">
      <p>{message(error)}</p>
      {error instanceof ApiError && error.status === 401 && (
        // A new tab, so whatever is typed here survives signing in again.
        <a href={endpoints.loginUrl} target="_blank" rel="noopener" className="inline-block underline">
          Sign in again
        </a>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry} className={BUTTON}>
          Try again
        </button>
      )}
    </div>
  );
}
