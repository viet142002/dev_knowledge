import { useState } from "react";
import { Link } from "react-router";
import { INPUT } from "../../ui";
import { GROUP_LABELS, matchTools, toolById, toolsByGroup, type ToolEntry } from "./registry";
import { useToolPrefs } from "./useToolPrefs";

function Section({ title, tools }: { title: string; tools: ToolEntry[] }) {
  if (tools.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {tools.map(({ id, slug, name, description, icon: Icon }) => (
          <li key={id}>
            <Link to={`/tools/${slug}`} className="flex h-full gap-3 rounded-lg bg-surface p-4 hover:bg-line">
              <Icon aria-hidden="true" className="size-5 shrink-0 text-accent" />
              <span className="min-w-0">
                <span className="block font-medium">{name}</span>
                <span className="block text-sm text-muted">{description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const offered = (ids: string[]) => ids.map(toolById).filter((tool): tool is ToolEntry => tool?.status === "available");

export function ToolsPage() {
  const [query, setQuery] = useState("");
  const { favorites, recent } = useToolPrefs();
  const filtering = query.trim() !== "";
  const matches = new Set(matchTools(query));
  const groups = toolsByGroup()
    .map(({ group, tools }) => ({ group, tools: filtering ? tools.filter((tool) => matches.has(tool)) : tools }))
    .filter(({ tools }) => tools.length > 0);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Developer Tools</h1>
      <input
        type="search"
        aria-label="Filter tools"
        placeholder="Filter tools…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className={INPUT}
      />
      {!filtering && (
        <>
          <Section title="Favorites" tools={offered(favorites)} />
          <Section title="Recent" tools={offered(recent)} />
        </>
      )}
      {groups.map(({ group, tools }) => (
        <Section key={group} title={GROUP_LABELS[group]} tools={tools} />
      ))}
      {filtering && groups.length === 0 && <p>No tools match</p>}
    </div>
  );
}
