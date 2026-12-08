import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { Field } from "../../../ui";
import { LazyMarkdown } from "../../markdown/LazyMarkdown";
import { Workspace } from "../Workspace";

const MAX_CHARS = 200_000;
// Parsing runs on the main thread, and thousands of nested blocks take it from seconds to minutes.
const MAX_MARKERS = 5_000;
const PAUSE_MS = 300;
const EXAMPLE = "# Title\n\nSome **bold** text.\n\n- one\n- two";

/** Why the text is not rendered, or null. */
function refusal(text: string): string | null {
  if (text.length > MAX_CHARS) return "Text is too large to preview (limit: 200,000 characters)";
  // The ">", "-" and "1." that open each line.
  const prefixes = text.match(/^(?:[ \t]*(?:>|(?:[-+*]|\d{1,9}[.)])[ \t]))+/gm) ?? [];
  const markers = prefixes.reduce((sum, prefix) => sum + prefix.match(/>|[-+*]|\d+/g)!.length, 0);
  return markers > MAX_MARKERS ? "Too many quotes or list items to preview (limit: 5,000)" : null;
}

// A link into this site would drop the typed text, or put a heading made from it in the address.
function stayHere(event: MouseEvent) {
  const link = (event.target as Element).closest("a");
  if (link && link.origin === location.origin && link.target !== "_blank") event.preventDefault();
}

export default function MarkdownPreviewTool() {
  const [text, setText] = useState("");
  const [shown, setShown] = useState("");
  const error = refusal(text);

  useEffect(() => {
    if (!text || error) return;
    const timer = setTimeout(() => setShown(text), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text, error]);

  const edit = (value: string) => {
    setText(value);
    if (!value || refusal(value)) setShown("");
  };
  // The same element between pauses, so that a keystroke does not parse the old text again.
  const preview = useMemo(() => (shown ? <LazyMarkdown content={shown} noImages /> : null), [shown]);

  return (
    <Workspace
      toolId="markdown-preview"
      tall
      input={
        <Field label="Markdown">
          {(control) => (
            <textarea {...control} rows={16} spellCheck={false} placeholder="Write Markdown here" value={text} onChange={(event) => edit(event.target.value)} />
          )}
        </Field>
      }
      output={
        <div className="space-y-1">
          <p aria-hidden="true" className="text-sm font-medium">
            Preview
          </p>
          <div
            role="region"
            aria-label="Preview"
            onClickCapture={stayHere}
            // A middle click would open the link in a new tab, and put it in history.
            onAuxClickCapture={stayHere}
            className="min-h-40 lg:min-h-[calc(100dvh-27rem)] overflow-x-auto rounded-md bg-input-second p-3 break-words [--surface:var(--canvas)]"
          >
            {preview}
          </div>
        </div>
      }
      outputText={shown}
      error={error}
      onExample={() => edit(EXAMPLE)}
      onClear={() => edit("")}
    />
  );
}
