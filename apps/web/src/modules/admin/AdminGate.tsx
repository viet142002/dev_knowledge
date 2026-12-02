import { Suspense } from "react";
import { NavLink, Outlet } from "react-router";
import { endpoints } from "../../api/endpoints";
import { BUTTON } from "../../ui";
import { useAuth } from "../auth/AuthProvider";

const LINKS = [
  { to: "/admin", label: "Dashboard" },
  { to: "/admin/knowledge", label: "Articles" },
  { to: "/admin/categories", label: "Categories" },
  { to: "/admin/tags", label: "Tags" },
];

/** Admin pages render only for a signed-in owner; the API checks the session again on every call. */
export function AdminGate() {
  const { status, retry } = useAuth();

  if (status !== "signedIn") {
    return (
      <>
        <h1 className="text-2xl font-semibold">Admin</h1>
        <div className="mt-4 space-y-3">
          {status === "loading" && <p>Checking sign-in…</p>}
          {status === "signedOut" && (
            // A plain link: sign-in needs a full page load, not a client route.
            <a href={endpoints.loginUrl} className={BUTTON}>
              Sign in with GitHub
            </a>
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

  return (
    <>
      <nav aria-label="Admin" className="mb-4">
        <ul className="flex flex-wrap gap-2">
          {LINKS.map(({ to, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === "/admin"}
                className={({ isActive }) =>
                  `${BUTTON} ${isActive ? "bg-neutral-100 font-medium dark:bg-neutral-900" : ""}`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <Suspense fallback={<p>Loading…</p>}>
        <Outlet />
      </Suspense>
    </>
  );
}
