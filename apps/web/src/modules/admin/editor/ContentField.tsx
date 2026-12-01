import type { EditorView } from "@codemirror/view";
import { PROGRAMMING_LANGUAGES } from "@devspace/shared";
import { useEffect, useId, useRef, useState } from "react";
import { BUTTON, INPUT } from "../../../ui";
import { LazyMarkdown } from "../../markdown/LazyMarkdown";
import { format, type FormatAction } from "./format";
import { MarkdownEditor } from "./MarkdownEditor";

const MODES = ["Edit", "Split", "Preview"] as const;

const ACTIONS: [FormatAction, string][] = [
  ["bold", "Bold"], ["italic", "Italic"], ["heading", "Heading"], ["link", "Link"], ["list", "List"],
  ["table", "Table"], ["code", "Code block"],
];

/** The value as it was once it had stopped changing for `delay` milliseconds. */
function useSettled(value: string, delay: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

interface Props {
  value: string;
  onChange(value: string): void;
  disabled: boolean;
  error?: string;
}

/** The article's Markdown: editor, toolbar and preview. */
export function ContentField({ value, onChange, disabled, error }: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  const view = useRef<EditorView>(null);
  const [mode, setMode] = useState<(typeof MODES)[number]>("Edit");
  const [language, setLanguage] = useState("");
  // A long article takes too long to render on every key press, so a split view waits for a pause.
  const settled = useSettled(value, 250);
  const preview = mode === "Split" ? settled : value;
  const editing = mode !== "Preview";

  const apply = (action: FormatAction) => {
    const editor = view.current!;
    editor.dispatch({ ...format(editor.state, action, language), userEvent: "input", scrollIntoView: true });
    editor.focus();
  };

  return (
    <div className="space-y-2" data-wide={mode === "Split" || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={id} onClick={() => view.current?.focus()} className="text-sm font-medium">
          Content (Markdown)
        </span>
        <div role="group" aria-label="View" className="flex gap-1">
          {MODES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={mode === name}
              onClick={() => setMode(name)}
              className={`${BUTTON} ${mode === name ? "bg-neutral-100 font-medium dark:bg-neutral-900" : ""}`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-1">
        {ACTIONS.map(([action, label]) => (
          <button key={action} type="button" disabled={disabled || !editing} onClick={() => apply(action)} className={BUTTON}>
            {label}
          </button>
        ))}
        <select
          aria-label="Code language"
          value={language}
          disabled={disabled || !editing}
          onChange={(event) => setLanguage(event.target.value)}
          className={`${INPUT} !w-auto`}
        >
          <option value="">None</option>
          {PROGRAMMING_LANGUAGES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <div className={mode === "Split" ? "grid gap-3 lg:grid-cols-2" : ""}>
        {/* Hidden rather than removed, so the cursor and undo history survive a preview. */}
        <div className="min-w-0" hidden={!editing}>
          <MarkdownEditor
            viewRef={view}
            value={value}
            onChange={onChange}
            disabled={disabled}
            labelledBy={id}
            invalid={error !== undefined}
            describedBy={error ? errorId : undefined}
          />
        </div>
        {mode !== "Edit" && (
          <div role="region" aria-label="Preview" className="min-w-0 rounded border border-neutral-300 p-3 dark:border-neutral-700">
            {preview.trim() ? <LazyMarkdown content={preview} /> : <p>Nothing to preview.</p>}
          </div>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
