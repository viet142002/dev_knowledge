import { describe, expect, it, vi } from "vitest";
import { compareText, highlight, MAX_COMPARE_CHARS, sideBySide, wordDiff, type CompareOptions } from "../src/modules/tools/string-compare/logic";

const OFF: CompareOptions = { ignoreWhitespace: false, ignoreCase: false, ignoreLineEndings: false };
const rows = (a: string, b: string, options: Partial<CompareOptions> = {}) => {
  const result = compareText(a, b, { ...OFF, ...options });
  if (!result.ok) throw new Error(result.error);
  return result.rows.map(({ kind, text }) => `${kind} ${text}`);
};

describe("compareText", () => {
  it("lists removed lines before the added ones", () => {
    expect(rows("a\nb\nc", "a\nx\nc")).toEqual(["same a", "removed b", "added x", "same c"]);
  });
  it("keeps identical inputs the same", () => {
    expect(rows("a\nb", "a\nb")).toEqual(["same a", "same b"]);
  });
  it("treats an empty side as having no lines", () => {
    expect(rows("", "a")).toEqual(["added a"]);
    expect(rows("a", "")).toEqual(["removed a"]);
  });
  it("does not mark the old last line when lines are appended", () => {
    expect(rows("a", "a\nb")).toEqual(["same a", "added b"]);
  });
  it("applies each option", () => {
    expect(rows("A", "a", { ignoreCase: true })).toEqual(["same a"]);
    expect(rows("a  b", "a b", { ignoreWhitespace: true })).toEqual(["same a b"]);
    expect(rows("a\r\nb", "a\nb", { ignoreLineEndings: true })).toEqual(["same a", "same b"]);
    expect(rows("a\r\nb", "a\nb")).not.toEqual(["same a", "same b"]);
  });
  it("does not count one-sided or appended lines against the edit bound", () => {
    const many = (count: number) => Array.from({ length: count }, (_, i) => `n${i}`);
    expect(rows("", many(5000).join("\n"))).toHaveLength(5000);
    expect(rows(many(5000).join("\n"), "")).toHaveLength(5000);
    const ten = many(10).join("\n");
    const appended = rows(ten, `${ten}\n${many(4001).join("\n")}`);
    expect(appended.filter((row) => row.startsWith("same"))).toHaveLength(10);
    expect(appended.filter((row) => row.startsWith("added"))).toHaveLength(4001);
  });
  it("keeps the original text of a line that only differs in an ignored way", () => {
    expect(compareText("A", "a", { ...OFF, ignoreCase: true })).toEqual({ ok: true, rows: [{ kind: "same", text: "a", oldText: "A" }] });
  });
  it("refuses a side over the limit", () => {
    const long = "a".repeat(MAX_COMPARE_CHARS + 1);
    const error = { ok: false, error: "Each side may have at most 500,000 characters" };
    expect(compareText(long, "a", OFF)).toEqual(error);
    expect(compareText("a", long, OFF)).toEqual(error);
  });
  it("gives up, saying so, on large texts that differ completely", () => {
    const side = (prefix: string) => Array.from({ length: 20_000 }, (_, i) => `${prefix}${i}`).join("\n");
    const started = Date.now();
    expect(compareText(side("a"), side("b"), OFF)).toEqual({
      ok: false,
      error: "These texts differ too much to compare. Try smaller parts of them.",
    });
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

const changed = (segments: { text: string; changed: boolean }[]) => segments.filter((s) => s.changed).map((s) => s.text);

describe("wordDiff", () => {
  it("marks only the changed words", () => {
    const { left, right } = wordDiff("the quick fox", "the slow fox");
    expect(changed(left)).toEqual(["quick"]);
    expect(changed(right)).toEqual(["slow"]);
    expect(left.map((s) => s.text).join("")).toBe("the quick fox");
    expect(right.map((s) => s.text).join("")).toBe("the slow fox");
  });
  it("follows ignore case and ignore whitespace, keeping each side's text", () => {
    const cased = wordDiff("Foo bar", "foo baz", { ...OFF, ignoreCase: true });
    expect(changed(cased.left)).toEqual(["bar"]);
    expect(changed(cased.right)).toEqual(["baz"]);
    expect(cased.left.map((s) => s.text).join("")).toBe("Foo bar");
    const spaced = wordDiff("  a   b c", "a b d", { ...OFF, ignoreWhitespace: true });
    expect(changed(spaced.left)).toEqual(["c"]);
    expect(changed(spaced.right)).toEqual(["d"]);
    expect(spaced.left.map((s) => s.text).join("")).toBe("  a   b c");
  });
  it("marks whole lines when two long lines differ too much", () => {
    const a = "a ".repeat(100_000);
    const b = "b ".repeat(100_000);
    const started = Date.now();
    expect(wordDiff(a, b)).toEqual({ left: [{ text: a, changed: true }], right: [{ text: b, changed: true }] });
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe("highlight", () => {
  const pairs = Array.from({ length: 3 }, () => ({
    left: { kind: "removed", text: "a" } as const,
    right: { kind: "added", text: "b" } as const,
  }));
  it("stops when its total time budget is spent", () => {
    let time = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => (time += 150));
    const { words, stopped } = highlight(pairs);
    clock.mockRestore();
    expect(stopped).toBe(true);
    expect(words.size).toBe(2);
  });
  it("highlights every pair within the budget", () => {
    expect(highlight(pairs)).toMatchObject({ stopped: false, words: { size: 6 } });
  });
});

describe("sideBySide", () => {
  it("pairs removed with added and leaves null opposite the extras", () => {
    const a = { kind: "same", text: "a" } as const;
    const b = { kind: "removed", text: "b" } as const;
    const x = { kind: "added", text: "x" } as const;
    const y = { kind: "added", text: "y" } as const;
    expect(sideBySide([a, b, x, y])).toEqual([
      { left: a, right: a },
      { left: b, right: x },
      { left: null, right: y },
    ]);
    expect(sideBySide([b, a])).toEqual([
      { left: b, right: null },
      { left: a, right: a },
    ]);
  });
});
