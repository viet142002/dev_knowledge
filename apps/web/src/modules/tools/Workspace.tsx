import { Star } from "lucide-react";
import type { ReactNode } from "react";
import { useToast } from "../../layout/Toast";
import { BUTTON, SELECTED } from "../../ui";
import { toolById } from "./registry";
import { useToolPrefs } from "./useToolPrefs";

const TOUCH_BUTTON = `${BUTTON} max-sm:min-h-11`;
const RUN_KEYS = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘Enter" : "Ctrl+Enter";

interface WorkspaceProps {
  toolId: string;
  toolbar?: ReactNode;
  input: ReactNode;
  output: ReactNode;
  outputText?: string;
  error?: ReactNode;
  status?: ReactNode;
  onRun?(): void;
  copyLabel?: string;
  /** For output too wide for half the page. */
  stacked?: boolean;
  /** For tools whose boxes are the whole page: they grow with the window. */
  tall?: boolean;
  onExample?(): void;
  onClear(): void;
  /** Only for tools with options; without them it would be a second Clear. */
  onReset?(): void;
}

export function Workspace({ toolId, toolbar, input, output, outputText, copyLabel = "Copy", stacked, tall, error, status, onRun, onExample, onClear, onReset }: WorkspaceProps) {
  const tool = toolById(toolId);
  const { favorites, toggleFavorite } = useToolPrefs();
  const toast = useToast();
  const panes = (copyButton?: ReactNode) => {
    // A list is a set of warnings about readable input (JWT), not a fault in what was typed.
    const failed = Boolean(error) && !Array.isArray(error);
    return (
      <div className={`grid gap-4 ${stacked ? "" : "lg:grid-cols-2"} ${tall ? "lg:[&_textarea]:min-h-[calc(100dvh-27rem)]" : ""}`}>
        <div className="min-w-0 space-y-2">
          <div className={failed ? "[&_textarea:not([readonly])]:border-danger" : ""}>{input}</div>
          {/* Always there, and never display:none, or some screen readers miss the first error. */}
          <p role="alert" className="text-sm wrap-break-word text-danger">
            {error}
          </p>
        </div>
        <div className="min-w-0 space-y-2">
          {output}
          {copyButton}
        </div>
      </div>
    );
  };
  if (!tool) return panes();

  const favorite = favorites.includes(tool.id);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(outputText ?? "");
      toast("Copied");
    } catch {
      toast("Copy failed");
    }
  };

  return (
    <div
      data-wide
      className="space-y-4 [&_textarea]:font-mono max-sm:[&_:is(input,select,textarea)]:text-base"
      onKeyDown={(event) => {
        if (!onRun || event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        onRun();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight">{tool.name}</h1>
          <p className="text-muted">{tool.description}</p>
        </div>
        <button
          type="button"
          aria-pressed={favorite}
          onClick={() => toggleFavorite(tool.id)}
          className={`${TOUCH_BUTTON} shrink-0 max-sm:min-w-11 ${favorite ? SELECTED : ""}`}
        >
          <Star aria-hidden="true" size={14} className={`inline align-[-2px] sm:mr-1 ${favorite ? "fill-current" : ""}`} />
          <span className="max-sm:sr-only">Favorite</span>
        </button>
      </div>
      {toolbar && (
        // Bottoms line up, because some controls carry a label above them.
        <div className="flex flex-wrap items-end gap-2 [&>label]:min-h-9.5 max-sm:[&_button]:min-h-11">
          {toolbar}
          {onRun && <span className="self-end py-2 text-sm text-muted max-sm:hidden">{RUN_KEYS}</span>}
        </div>
      )}
      {panes(
        <div className="flex justify-end">
          <button type="button" disabled={!outputText} onClick={copy} className={TOUCH_BUTTON}>
            {copyLabel}
          </button>
        </div>,
      )}
      <div className="flex flex-wrap items-center gap-2">
        {onExample && (
          <button type="button" onClick={onExample} className={TOUCH_BUTTON}>
            Example
          </button>
        )}
        <button type="button" onClick={onClear} className={TOUCH_BUTTON}>
          Clear
        </button>
        {onReset && (
          <button type="button" onClick={onReset} className={TOUCH_BUTTON}>
            Reset
          </button>
        )}
        {/* Always there, so a screen reader announces what appears in it. */}
        <p role="status" className="text-sm text-muted">
          {status}
        </p>
      </div>
    </div>
  );
}
