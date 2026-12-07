import { Command } from "cmdk";
import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { usePaletteResults } from "./usePaletteResults";

const ITEM =
  "cursor-pointer rounded px-3 py-2 text-sm break-words data-[selected=true]:bg-accent data-[selected=true]:text-on-accent";
const HEADING = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted";

/** The layout mounts this only while it is open, so the box is empty each time it opens. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose(): void }) {
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement | null>(null);
  const navigate = useNavigate();
  const results = usePaletteResults(query);
  // close() rather than unmounting, so the browser returns focus to the opener.
  const close = () => dialog.current?.close();
  const go = (to: string) => {
    void navigate(to);
    close();
  };
  if (!open) return null;

  const term = query.trim();
  const found = [results.knowledge, results.categories, results.tags, results.tools, results.pages];
  const empty = !results.searching && found.every((list) => list.length === 0);
  const group = (heading: string, entries: { id: string; label: string; to: string }[], prefix: string) =>
    entries.length > 0 && (
      <Command.Group heading={heading} className={HEADING}>
        {entries.map((entry) => (
          <Command.Item key={entry.id} value={`${prefix}:${entry.id}`} onSelect={() => go(entry.to)} className={ITEM}>
            {entry.label}
          </Command.Item>
        ))}
      </Command.Group>
    );

  return (
    <dialog
      aria-label="Search"
      ref={(element) => {
        dialog.current = element;
        if (element && !element.open) {
          element.showModal();
          // Browsers focus the first control themselves; this makes the same true elsewhere.
          element.querySelector("input")?.focus();
        }
      }}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="fixed top-[10vh] left-1/2 m-0 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 rounded-lg bg-canvas p-0 text-fg shadow-xl backdrop:bg-black/50"
    >
      <Command shouldFilter={false} loop label="Search knowledge, categories, tags, tools and pages" className="p-2">
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder="Search…"
          className="mb-2 block w-full rounded border border-control bg-canvas px-3 py-2 text-sm"
        />
        <Command.List className="max-h-[60vh] overflow-y-auto">
          {term && (
            <Command.Item
              value="search-for"
              onSelect={() => go(`/knowledge?${new URLSearchParams({ q: term })}`)}
              className={ITEM}
            >
              Search for “{term}”
            </Command.Item>
          )}
          {group("Articles", results.knowledge.map((k) => ({ id: k.id, label: k.title, to: `/knowledge/${k.slug}` })), "article")}
          {group("Categories", results.categories, "category")}
          {group("Tags", results.tags, "tag")}
          {group("Tools", results.tools, "tool")}
          {group("Pages", results.pages, "page")}
          {results.searching && <p role="status" className="px-3 py-2 text-sm">Searching…</p>}
          {results.error != null && (
            <p role="alert" className="px-3 py-2 text-sm text-danger">
              Could not search articles.
            </p>
          )}
          {empty && <p className="px-3 py-2 text-sm">No matches</p>}
        </Command.List>
        <p aria-hidden="true" className="mt-2 hidden px-1 pt-2 text-xs text-muted sm:block">
          ↑↓ to move · Enter to open · Esc to close
        </p>
      </Command>
    </dialog>
  );
}
