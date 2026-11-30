import { NavLink } from "react-router";

const LINKS = [
  { to: "/", label: "Home" },
  { to: "/knowledge", label: "Knowledge" },
  { to: "/favorites", label: "Favorites" },
  { to: "/tools", label: "Developer Tools" },
  { to: "/settings", label: "Settings" },
];

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main">
      <ul className="space-y-1">
        {LINKS.map(({ to, label }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === "/"}
              onClick={onNavigate}
              className={({ isActive }) =>
                `block rounded px-3 py-2 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-900 ${
                  isActive ? "bg-neutral-100 font-medium dark:bg-neutral-900" : "text-neutral-600 dark:text-neutral-400"
                }`
              }
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
