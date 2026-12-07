import { useEffect, useMemo, useState } from "react";
import { BUTTON, Field, SELECTED } from "../../../ui";
import { Workspace } from "../Workspace";
import { compareText, sideBySide, wordDiff, type CompareOptions, type CompareResult, type DiffRow, type Segment } from "./logic";

const MAX_SHOWN_ROWS = 2000;
const DEBOUNCE_MS = 250;
const DEFAULT_OPTIONS: CompareOptions = { ignoreWhitespace: false, ignoreCase: false, ignoreLineEndings: false };
const OPTIONS: { key: keyof CompareOptions; label: string }[] = [
  { key: "ignoreWhitespace", label: "Ignore whitespace" },
  { key: "ignoreCase", label: "Ignore case" },
  { key: "ignoreLineEndings", label: "Ignore line endings" },
];
const VIEWS = [
  { value: "split", label: "Side-by-side" },
  { value: "inline", label: "Inline" },
] as const;
const KINDS = {
  same: { marker: "", row: "", word: "" },
  added: { marker: "+", row: "bg-accent/10", word: "bg-accent/25" },
  removed: { marker: "−", row: "bg-danger/10", word: "bg-danger/25" },
};

function Line({ row, segments }: { row: DiffRow | null; segments?: Segment[] }) {
  if (!row) return <li />;
  const { marker, row: background, word } = KINDS[row.kind];
  return (
    <li className={`flex min-w-0 gap-1 px-1 ${background}`}>
      <span className="w-3 shrink-0 select-none">{marker}</span>
      <span className="min-w-0 whitespace-pre-wrap wrap-anywhere">
        {segments
          ? segments.map(({ text, changed }, i) =>
              changed ? (
                <mark key={i} className={`text-fg ${word}`}>
                  {text}
                </mark>
              ) : (
                text
              ),
            )
          : row.text}
      </span>
    </li>
  );
}

function Differences({ rows, view }: { rows: DiffRow[]; view: "split" | "inline" }) {
  const { shown, pairs, words } = useMemo(() => {
    const shown = rows.slice(0, MAX_SHOWN_ROWS);
    const pairs = sideBySide(shown);
    const words = new Map<DiffRow, Segment[]>();
    for (const { left, right } of pairs) {
      if (left?.kind !== "removed" || !right) continue;
      const diff = wordDiff(left.text, right.text);
      words.set(left, diff.left);
      words.set(right, diff.right);
    }
    return { shown, pairs, words };
  }, [rows]);
  const line = (row: DiffRow | null, key: string) => <Line key={key} row={row} segments={row ? words.get(row) : undefined} />;

  return (
    <ol
      aria-label="Differences"
      className={`max-h-[32rem] overflow-y-auto rounded-md border border-control py-1 font-mono text-xs ${view === "split" ? "grid grid-cols-2 content-start gap-x-2" : ""}`}
    >
      {view === "split" ? pairs.flatMap(({ left, right }, i) => [line(left, `l${i}`), line(right, `r${i}`)]) : shown.map((row, i) => line(row, `${i}`))}
    </ol>
  );
}

function summary(rows: DiffRow[]) {
  const added = rows.filter((row) => row.kind === "added").length;
  const removed = rows.filter((row) => row.kind === "removed").length;
  const text = added || removed ? `${added} added, ${removed} removed` : "No differences";
  if (rows.length <= MAX_SHOWN_ROWS) return text;
  return `${text}. Showing first ${MAX_SHOWN_ROWS.toLocaleString("en-US")} rows of ${rows.length.toLocaleString("en-US")}`;
}

export default function StringCompareTool() {
  const [original, setOriginal] = useState("");
  const [changed, setChanged] = useState("");
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [view, setView] = useState<"split" | "inline">("split");
  const [result, setResult] = useState<CompareResult | null>(null);
  const empty = !original && !changed;

  useEffect(() => {
    if (empty) {
      setResult(null);
      return;
    }
    const timer = setTimeout(() => setResult(compareText(original, changed, options)), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [original, changed, options, empty]);

  const done = empty ? null : result;
  const rows = done?.ok ? done.rows : null;
  const clear = () => {
    setOriginal("");
    setChanged("");
  };
  const side = (label: string, value: string, set: (value: string) => void) => (
    <Field label={label}>
      {(control) => <textarea {...control} rows={8} spellCheck={false} value={value} onChange={(event) => set(event.target.value)} />}
    </Field>
  );

  return (
    <Workspace
      toolId="string-compare"
      toolbar={
        <>
          {VIEWS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={view === value ? `${BUTTON} ${SELECTED}` : BUTTON}
            >
              {label}
            </button>
          ))}
          {OPTIONS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-1 text-sm max-sm:min-h-11">
              <input type="checkbox" checked={options[key]} onChange={(event) => setOptions({ ...options, [key]: event.target.checked })} />
              {label}
            </label>
          ))}
        </>
      }
      input={
        <div className="space-y-3">
          {side("Original", original, setOriginal)}
          {side("Changed", changed, setChanged)}
        </div>
      }
      output={rows && <Differences rows={rows} view={view} />}
      outputText={rows?.map(({ kind, text }) => `${kind === "added" ? "+" : kind === "removed" ? "-" : " "} ${text}`).join("\n")}
      error={done && !done.ok ? done.error : null}
      status={rows ? summary(rows) : undefined}
      onClear={clear}
      onReset={() => {
        clear();
        setOptions(DEFAULT_OPTIONS);
        setView("split");
      }}
    />
  );
}
