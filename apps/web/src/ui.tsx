import { useId, type ReactNode } from "react";

export const BUTTON =
  "inline-block rounded border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-900";
export const INPUT =
  "block w-full rounded border border-neutral-300 bg-white px-3 py-2 text-sm aria-invalid:border-red-600 dark:border-neutral-700 dark:bg-neutral-950";

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
export const formatDate = (ms: number) => dateFormat.format(ms);

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange(page: number): void }) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className={BUTTON}>
        Previous
      </button>
      <p className="text-sm">
        Page {page} of {pages}
      </p>
      <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)} className={BUTTON}>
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
        <p id={errorId} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
