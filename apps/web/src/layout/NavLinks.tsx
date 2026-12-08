import { NavLink, useLocation } from "react-router";
import { CURRENT } from "../ui";
import { useAuth } from "../modules/auth/AuthProvider";
import { KnowledgeNav } from "../modules/knowledge/KnowledgeNav";
import { ToolsNav } from "../modules/tools/ToolsNav";

export const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/knowledge", label: "Knowledge" },
  { to: "/favorites", label: "Favorites" },
  { to: "/tools", label: "Developer Tools" },
  { to: "/admin", label: "Admin", ownerOnly: true },
  { to: "/settings", label: "Settings" },
];

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const signedIn = useAuth().status === "signedIn";
  const { pathname } = useLocation();
  const inKnowledge = pathname === "/favorites" || pathname === "/knowledge" || pathname.startsWith("/knowledge/");
  const inTools = pathname === "/tools" || pathname.startsWith("/tools/");
  return (
    <>
      <nav aria-label="Main">
        <ul className="space-y-1">
          {NAV_LINKS.filter((link) => signedIn || !link.ownerOnly).map(({ to, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === "/"}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `block rounded px-3 py-2 text-sm hover:bg-line ${
                    isActive ? CURRENT : "text-muted"
                  }`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      {inKnowledge && <KnowledgeNav onNavigate={onNavigate} />}
      {inTools && <ToolsNav onNavigate={onNavigate} />}
    </>
  );
}
