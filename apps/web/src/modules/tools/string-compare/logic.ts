import { diffArrays, wordsWithSpaceDiff } from "diff";

export const MAX_COMPARE_CHARS = 500_000;
// The diff runs on the main thread and its cost grows with the square of the number of edits.
// shortcut: gives up past these bounds, move the diff to a worker if people need bigger ones.
const MAX_LINE_EDITS = 4000;
const LINE_TIMEOUT_MS = 1000;
// Small because it applies to every paired line on screen; the budget bounds all of them together.
const MAX_WORD_EDITS = 200;
const WORD_BUDGET_MS = 200;

export interface CompareOptions {
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
  ignoreLineEndings: boolean;
}
export interface DiffRow {
  kind: "same" | "added" | "removed";
  text: string;
  /** The original line of a "same" row, when an ignored difference makes it read differently. */
  oldText?: string;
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
  const oldKeys = oldLines.map(key);
  const newKeys = newLines.map(key);
  // Common ends are set aside so that only real edits count against the bounds.
  const shorter = Math.min(oldKeys.length, newKeys.length);
  let start = 0;
  while (start < shorter && oldKeys[start] === newKeys[start]) start++;
  let end = 0;
  while (end < shorter - start && oldKeys[oldKeys.length - 1 - end] === newKeys[newKeys.length - 1 - end]) end++;
  const oldMiddle = oldKeys.slice(start, oldKeys.length - end);
  const newMiddle = newKeys.slice(start, newKeys.length - end);
  // Whole lines as array items: diffLines would call a last line changed once a newline follows it.
  const changes =
    oldMiddle.length && newMiddle.length
      ? diffArrays(oldMiddle, newMiddle, { maxEditLength: MAX_LINE_EDITS, timeout: LINE_TIMEOUT_MS })
      : [
          { added: false, removed: true, count: oldMiddle.length },
          { added: true, removed: false, count: newMiddle.length },
        ];
  if (!changes) return { ok: false, error: "These texts differ too much to compare. Try smaller parts of them." };

  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  const same = (count: number) => {
    for (let n = 0; n < count; n++) {
      const oldText = oldLines[i++]!;
      const text = newLines[j++]!;
      rows.push(oldText === text ? { kind: "same", text } : { kind: "same", text, oldText });
    }
  };
  same(start);
  for (const { added, removed, count } of changes) {
    if (!added && !removed) same(count);
    else for (let n = 0; n < count; n++) rows.push(removed ? { kind: "removed", text: oldLines[i++]! } : { kind: "added", text: newLines[j++]! });
  }
  same(end);
  return { ok: true, rows };
}

export function wordDiff(oldLine: string, newLine: string, options?: CompareOptions): { left: Segment[]; right: Segment[] } {
  const key = (token: string) => {
    if (options?.ignoreWhitespace && !token.trim()) return " ";
    return options?.ignoreCase ? token.toLowerCase() : token;
  };
  // Tokens are diffed by key and cut from their own side, so each side keeps its original text.
  const oldTokens: string[] = Array.from(wordsWithSpaceDiff.tokenize(oldLine));
  const newTokens: string[] = Array.from(wordsWithSpaceDiff.tokenize(newLine));
  const changes = diffArrays(oldTokens.map(key), newTokens.map(key), { maxEditLength: MAX_WORD_EDITS });
  if (!changes) return { left: [{ text: oldLine, changed: true }], right: [{ text: newLine, changed: true }] };
  const left: Segment[] = [];
  const right: Segment[] = [];
  const segment = (tokens: string[], changed: boolean): Segment => {
    const text = tokens.join("");
    return { text, changed: changed && !(options?.ignoreWhitespace && !text.trim()) };
  };
  let i = 0;
  let j = 0;
  for (const { added, removed, count } of changes) {
    if (!added) left.push(segment(oldTokens.slice(i, (i += count)), removed));
    if (!removed) right.push(segment(newTokens.slice(j, (j += count)), added));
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

/** Word segments for the paired rows, until the time budget runs out. */
export function highlight(pairs: ReturnType<typeof sideBySide>, options?: CompareOptions) {
  const words = new Map<DiffRow, Segment[]>();
  const started = performance.now();
  for (const { left, right } of pairs) {
    if (left?.kind !== "removed" || !right) continue;
    if (performance.now() - started > WORD_BUDGET_MS) return { words, stopped: true };
    const diff = wordDiff(left.text, right.text, options);
    words.set(left, diff.left);
    words.set(right, diff.right);
  }
  return { words, stopped: false };
}
