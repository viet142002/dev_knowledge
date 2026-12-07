import { diffArrays, diffWordsWithSpace } from "diff";

export const MAX_COMPARE_CHARS = 500_000;
// The diff runs on the main thread and its cost grows with the square of the number of edits.
// shortcut: gives up past these bounds, move the diff to a worker if people need bigger ones.
const MAX_LINE_EDITS = 4000;
const LINE_TIMEOUT_MS = 1000;
// Small because it applies to every paired line on screen.
const MAX_WORD_EDITS = 200;

export interface CompareOptions {
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
  ignoreLineEndings: boolean;
}
export interface DiffRow {
  kind: "same" | "added" | "removed";
  text: string;
}
export type CompareResult = { ok: true; rows: DiffRow[] } | { ok: false; error: string };
export interface Segment {
  text: string;
  changed: boolean;
}

export function compareText(a: string, b: string, { ignoreWhitespace, ignoreCase, ignoreLineEndings }: CompareOptions): CompareResult {
  if (a.length > MAX_COMPARE_CHARS || b.length > MAX_COMPARE_CHARS) {
    return { ok: false, error: "Each side may have at most 500,000 characters" };
  }
  const lines = (text: string) => (text ? (ignoreLineEndings ? text.replaceAll("\r\n", "\n") : text).split("\n") : []);
  const key = (line: string) => {
    const spaced = ignoreWhitespace ? line.replace(/\s+/g, " ").trim() : line;
    return ignoreCase ? spaced.toLowerCase() : spaced;
  };
  const oldLines = lines(a);
  const newLines = lines(b);
  // Whole lines as array items: diffLines would call a last line changed once a newline follows it.
  const changes = diffArrays(oldLines.map(key), newLines.map(key), { maxEditLength: MAX_LINE_EDITS, timeout: LINE_TIMEOUT_MS });
  if (!changes) return { ok: false, error: "These texts differ too much to compare. Try smaller parts of them." };

  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  for (const { added, removed, count } of changes) {
    for (let n = 0; n < count; n++) {
      if (removed) rows.push({ kind: "removed", text: oldLines[i++]! });
      else {
        rows.push({ kind: added ? "added" : "same", text: newLines[j++]! });
        if (!added) i++;
      }
    }
  }
  return { ok: true, rows };
}

export function wordDiff(oldLine: string, newLine: string): { left: Segment[]; right: Segment[] } {
  const changes = diffWordsWithSpace(oldLine, newLine, { maxEditLength: MAX_WORD_EDITS });
  if (!changes) return { left: [{ text: oldLine, changed: true }], right: [{ text: newLine, changed: true }] };
  const left: Segment[] = [];
  const right: Segment[] = [];
  for (const { added, removed, value } of changes) {
    if (!added) left.push({ text: value, changed: removed });
    if (!removed) right.push({ text: value, changed: added });
  }
  return { left, right };
}

export function sideBySide(rows: DiffRow[]): { left: DiffRow | null; right: DiffRow | null }[] {
  const pairs: { left: DiffRow | null; right: DiffRow | null }[] = [];
  let removed: DiffRow[] = [];
  let added: DiffRow[] = [];
  const flush = () => {
    for (let i = 0; i < Math.max(removed.length, added.length); i++) {
      pairs.push({ left: removed[i] ?? null, right: added[i] ?? null });
    }
    removed = [];
    added = [];
  };
  for (const row of rows) {
    if (row.kind === "removed") {
      if (added.length) flush();
      removed.push(row);
    } else if (row.kind === "added") added.push(row);
    else {
      flush();
      pairs.push({ left: row, right: row });
    }
  }
  flush();
  return pairs;
}
