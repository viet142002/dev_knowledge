import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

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
/** A block that stands apart, and a list of rows. */
export const PANEL = "rounded-lg bg-surface p-4";
/** Rows are told apart by space alone: a filled row would swallow the chips, which are filled. */
export const ROWS = "space-y-2";
/** Where the reader is. */
export const CURRENT = "bg-accent/10 font-semibold text-accent";
/** Told apart by its fill. The border stays transparent: no 1px jump, and High Contrast mode draws it. */
export const INPUT =
  "block w-full rounded-md border border-transparent bg-input-primary px-3 py-2 text-sm [&:is(input,textarea):read-only]:bg-input-second focus-visible:bg-canvas focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-3 focus-visible:ring-accent/40 aria-invalid:border-danger aria-invalid:bg-danger/5";

/** The closed box; the arrow is drawn by .select-box in styles.css. */
export const SELECT = `${INPUT} select-box pr-8`;

/** A filter chip: pressed means it is filtering. */
export const TOGGLE =
  "rounded-full border border-control px-3 py-1 text-sm break-words max-sm:min-h-11 hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent";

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

/** A button whose request is on its way. Its name stays the same. */
export function BusyButton({ busy, disabled, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy: boolean }) {
  return (
    <button {...rest} aria-busy={busy} disabled={busy || disabled}>
      {busy && <LoaderCircle aria-hidden="true" size={14} className="mr-1 inline animate-spin align-[-2px]" />}
      {children}
    </button>
  );
}

/**
 * A native modal dialog, mounted only while open: a centred card, a bottom sheet on a phone.
 * It returns focus itself, because the opener may be gone and some browsers never focused it.
 */
export function Modal({ label, onClose, returnFocus, children }: {
  label: string;
  onClose(): void;
  returnFocus(): HTMLElement | null | undefined;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const back = useRef(returnFocus);
  back.current = returnFocus;
  const attach = useCallback((element: HTMLDialogElement | null) => {
    dialog.current = element;
    if (element && !element.open) {
      element.showModal();
      element.querySelector<HTMLElement>("input, select, textarea")?.focus();
    }
  }, []);
  useEffect(() => () => back.current()?.focus(), []);

  return (
    <dialog
      ref={attach}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
      className="sheet fixed m-auto max-h-[85dvh] w-[min(28rem,calc(100vw-2rem))] rounded-lg bg-canvas p-0 text-fg shadow-xl backdrop:bg-black/50 max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
    >
      {/* The padding is inside: a click on the dialog itself means the backdrop. */}
      <div className="space-y-3 p-4">
        <h2 className="text-lg font-semibold">{label}</h2>
        {children}
      </div>
    </dialog>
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
