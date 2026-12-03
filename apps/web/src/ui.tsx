import { useId, type ReactNode } from "react";

const BUTTON_BASE =
  "inline-block rounded-md border px-3 py-2 text-sm enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50";
export const BUTTON = `${BUTTON_BASE} border-control hover:bg-surface`;
export const BUTTON_PRIMARY = `${BUTTON_BASE} border-accent bg-accent font-medium text-on-accent hover:opacity-90`;
export const BUTTON_DANGER = `${BUTTON_BASE} border-control text-danger hover:border-danger hover:bg-danger/10`;
export const CHIP = "inline-block rounded-sm bg-surface px-2.5 py-0.5 text-xs text-muted";
export const CHIP_LINK = `${CHIP} hover:bg-line hover:text-fg`;
/** The current tab or pressed toggle; "!" beats BUTTON's own border colour. */
export const SELECTED = "!border-accent bg-surface font-medium text-accent";
/** A status that still needs the owner to act. */
export const CHIP_ATTENTION = "inline-block rounded-sm border border-accent px-2.5 py-0.5 text-xs text-accent";
export const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";
/** A block that stands apart, and a list of rows inside one border. */
export const PANEL = "rounded-lg border border-line p-4";
export const ROWS = "divide-y divide-line rounded-lg border border-line [&>li]:px-4";
/** The accent bar that marks where the reader is. */
export const CURRENT = "bg-line font-medium text-fg shadow-[inset_2px_0_0_var(--accent)]";
export const INPUT =
  "block w-full rounded-md border border-control bg-canvas px-3 py-2 text-sm aria-invalid:border-danger";

const NAMES: Record<string, string> = {
  javascript: "JavaScript", typescript: "TypeScript", jsx: "JSX", tsx: "TSX", html: "HTML", css: "CSS",
  json: "JSON", yaml: "YAML", sql: "SQL", php: "PHP", csharp: "C#", cpp: "C++",
};
/** A type or language as people write it; the stored value stays lowercase. */
export const displayName = (value: string) => NAMES[value] ?? value.charAt(0).toUpperCase() + value.slice(1);

/** Placeholder rows that hold the space of what is coming. */
export function Loading() {
  return (
    <div className="space-y-3 py-3">
      <p className="sr-only">Loading…</p>
      {["w-2/3", "w-full", "w-5/6"].map((width) => (
        <div key={width} aria-hidden="true" className={`h-4 animate-pulse rounded bg-line ${width}`} />
      ))}
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
export const formatDate = (ms: number) => dateFormat.format(ms);

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange(page: number): void }) {
  if (pages <= 1 && page <= 1) return null;
  const go = (next: number) => {
    onChange(next);
    // The button is at the bottom of the old page; a keyboard reader continues from the top of the new one.
    document.getElementById("content")?.focus({ preventScroll: true });
  };
  return (
    <div className="flex items-center gap-3">
      <button type="button" disabled={page <= 1} onClick={() => go(page - 1)} className={BUTTON}>
        Previous
      </button>
      <p className="text-sm">
        Page {page} of {pages}
      </p>
      <button type="button" disabled={page >= pages} onClick={() => go(page + 1)} className={BUTTON}>
        Next
      </button>
    </div>
  );
}

interface Control {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
  className: string;
}

/** A labelled control with its error underneath. */
export function Field({ label, error, children }: { label: string; error?: string; children: (control: Control) => ReactNode }) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": error !== undefined, "aria-describedby": errorId, className: INPUT })}
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
