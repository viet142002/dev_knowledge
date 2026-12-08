import { Star } from "lucide-react";
import type { ReactNode } from "react";
import { useToast } from "../../layout/Toast";
import { BUTTON, SELECTED } from "../../ui";
import { toolById } from "./registry";
import { useToolPrefs } from "./useToolPrefs";

const TOUCH_BUTTON = `${BUTTON} max-sm:min-h-11`;

interface WorkspaceProps {
  toolId: string;
  toolbar?: ReactNode;
  input: ReactNode;
  output: ReactNode;
  outputText?: string;
  error?: ReactNode;
  status?: ReactNode;
  onRun?(): void;
  onClear(): void;
  onReset(): void;
}

export function Workspace({ toolId, toolbar, input, output, outputText, error, status, onRun, onClear, onReset }: WorkspaceProps) {
  const tool = toolById(toolId);
  const { favorites, toggleFavorite } = useToolPrefs();
  const toast = useToast();
  const panes = (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="min-w-0">{input}</div>
      <div className="min-w-0">{output}</div>
    </div>
  );
  if (!tool) return panes;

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
      className="space-y-4"
      onKeyDown={(event) => {
        if (!onRun || event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        onRun();
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight">{tool.name}</h1>
          <p className="text-muted">{tool.description}</p>
        </div>
        <button
          type="button"
          aria-pressed={favorite}
          onClick={() => toggleFavorite(tool.id)}
          className={favorite ? `${TOUCH_BUTTON} ${SELECTED}` : TOUCH_BUTTON}
        >
          <Star aria-hidden="true" size={14} className={`mr-1 inline align-[-2px] ${favorite ? "fill-current" : ""}`} />
          Favorite
        </button>
      </div>
      {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
      {panes}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={!outputText} onClick={copy} className={TOUCH_BUTTON}>
          Copy
        </button>
        <button type="button" onClick={onClear} className={TOUCH_BUTTON}>
          Clear
        </button>
        <button type="button" onClick={onReset} className={TOUCH_BUTTON}>
          Reset
        </button>
        {/* Always there, so a screen reader announces what appears in it. */}
        <p role="status" className="text-sm text-muted">
          {status}
        </p>
      </div>
      {/* Always there too, and never display:none, or some screen readers miss the first error. */}
      <p role="alert" className="text-sm wrap-break-word text-danger">
        {error}
      </p>
    </div>
  );
}
