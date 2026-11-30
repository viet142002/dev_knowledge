import { useState } from "react";
import { useAuth } from "../auth/AuthProvider";

const BUTTON =
  "inline-block rounded border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900";

export function AdminPage() {
  const { status, retry, signOut } = useAuth();
  const [signOutFailed, setSignOutFailed] = useState(false);
  const handleSignOut = async () => {
    setSignOutFailed(false);
    setSignOutFailed(!(await signOut()));
  };

  return (
    <>
      <h1 className="text-2xl font-semibold">Admin</h1>
      <div className="mt-4 space-y-3">
        {status === "loading" && <p>Checking sign-in…</p>}
        {status === "signedOut" && (
          // A plain link: sign-in needs a full page load, not a client route.
          <a href="/api/v1/auth/github" className={BUTTON}>
            Sign in with GitHub
          </a>
        )}
        {status === "signedIn" && (
          <>
            <p>You are signed in.</p>
            <button type="button" onClick={handleSignOut} className={BUTTON}>
              Sign out
            </button>
            {signOutFailed && (
              <p role="alert" className="text-red-700 dark:text-red-400">
                Sign out failed. Try again.
              </p>
            )}
          </>
        )}
        {status === "error" && (
          <>
            <p>Could not check sign-in.</p>
            <button type="button" onClick={retry} className={BUTTON}>
              Try again
            </button>
          </>
        )}
      </div>
    </>
  );
}
