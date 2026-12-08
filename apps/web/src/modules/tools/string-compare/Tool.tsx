import { useEffect, useId, useMemo, useState } from "react";
import { Field } from "../../../ui";
import { Segmented } from "../Segmented";
import { Workspace } from "../Workspace";
import { compareText, highlight, sideBySide, type CompareOptions, type CompareResult, type DiffRow, type Segment } from "./logic";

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

function Line({ row, segments, text }: { row: DiffRow | null; segments?: Segment[]; text?: string }) {
  if (!row) return <li aria-hidden="true" />;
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
          : (text ?? row.text)}
      </span>
    </li>
  );
}

interface DifferencesProps {
  shown: DiffRow[];
  pairs: ReturnType<typeof sideBySide>;
  words: Map<DiffRow, Segment[]>;
  view: "split" | "inline";
}

function Differences({ shown, pairs, words, view }: DifferencesProps) {
  const headingId = useId();
  const line = (row: DiffRow | null, key: string, text?: string) => (
    <Line key={key} row={row} segments={row ? words.get(row) : undefined} text={text} />
  );

  return (
    <div className="space-y-1">
      <h2 id={headingId} className="text-sm font-medium">
        Differences
      </h2>
      <ol
        aria-labelledby={headingId}
        className={`max-h-[32rem] overflow-y-auto rounded-md border border-control py-1 font-mono text-xs ${view === "split" ? "grid grid-cols-2 content-start gap-x-2" : ""}`}
      >
        {view === "split"
          ? pairs.flatMap(({ left, right }, i) => [line(left, `l${i}`, left?.oldText), line(right, `r${i}`)])
          : shown.map((row, i) => line(row, `${i}`))}
      </ol>
    </div>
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
  const [result, setResult] = useState<(CompareResult & { options: CompareOptions }) | null>(null);
  const empty = !original && !changed;

  useEffect(() => {
    if (empty) {
      setResult(null);
      return;
    }
    const timer = setTimeout(() => setResult({ ...compareText(original, changed, options), options }), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [original, changed, options, empty]);

  const done = empty ? null : result;
  const rows = done?.ok ? done.rows : null;
  const compared = done?.options;
  const table = useMemo(() => {
    if (!rows) return null;
    const shown = rows.slice(0, MAX_SHOWN_ROWS);
    const pairs = sideBySide(shown);
    return { shown, pairs, ...highlight(pairs, compared) };
  }, [rows, compared]);
  const counts = useMemo(() => rows && summary(rows), [rows]);
  const copyText = useMemo(
    () => rows?.map(({ kind, text }) => `${kind === "added" ? "+" : kind === "removed" ? "-" : " "} ${text}`).join("\n"),
    [rows],
  );
  const clear = () => {
    setOriginal("");
    setChanged("");
  };
  const side = (label: string, placeholder: string, value: string, set: (value: string) => void) => (
    <Field label={label}>
      {(control) => <textarea {...control} rows={8} spellCheck={false} placeholder={placeholder} value={value} onChange={(event) => set(event.target.value)} />}
    </Field>
  );

  return (
    <Workspace
      toolId="string-compare"
      toolbar={
        <>
          <Segmented label="View" value={view} options={VIEWS} onChange={setView} />
          {OPTIONS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-1 text-sm max-sm:min-h-11">
              <input type="checkbox" checked={options[key]} onChange={(event) => setOptions({ ...options, [key]: event.target.checked })} />
              {label}
            </label>
          ))}
        </>
      }
      input={
        <div className="grid gap-3 lg:grid-cols-2">
          {side("Original", "Paste the first text", original, setOriginal)}
          {side("Changed", "Paste the second text", changed, setChanged)}
        </div>
      }
      stacked
      output={
        table ? (
          <Differences {...table} view={view} />
        ) : (
          empty && <p className="rounded-md border border-dashed border-control p-6 text-center text-sm text-muted">Enter two texts to see what differs</p>
        )
      }
      outputText={copyText}
      error={done && !done.ok ? done.error : null}
      status={counts ? `${counts}${table?.stopped ? ". Word highlighting stopped early to keep the page responsive" : ""}` : undefined}
      onExample={() => {
        setOriginal("const total = 10\nreturn total");
        setChanged("const total = 12\nreturn total\n// done");
      }}
      onClear={clear}
      onReset={() => {
        clear();
        setOptions(DEFAULT_OPTIONS);
        setView("split");
      }}
    />
  );
}
