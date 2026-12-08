import { NavLink } from "react-router";
import { CURRENT } from "../../ui";
import { GROUP_LABELS, toolsByGroup } from "./registry";

export function ToolsNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Developer Tools" className="mt-3 space-y-2 pt-3 text-sm">
      {toolsByGroup().map(({ group, tools }) => {
        const links = (
          <ul>
            {tools.map((tool) => (
              <li key={tool.id}>
                <NavLink
                  to={`/tools/${tool.slug}`}
                  onClick={onNavigate}
                  className={({ isActive }) => `block rounded px-3 py-1.5 break-words hover:bg-line ${isActive ? CURRENT : "text-muted"}`}
                >
                  {tool.name}
                </NavLink>
              </li>
            ))}
          </ul>
        );
        // Folding away a single link saves nothing.
        return tools.length === 1 ? (
          <div key={group}>
            <p className="px-3 py-2 font-medium">{GROUP_LABELS[group]}</p>
            {links}
          </div>
        ) : (
          <details key={group} open>
            <summary className="cursor-pointer px-3 py-2 font-medium">{GROUP_LABELS[group]}</summary>
            {links}
          </details>
        );
      })}
    </nav>
  );
}
