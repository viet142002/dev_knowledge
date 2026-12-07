import { describe, expect, it } from "vitest";
import { compareText, MAX_COMPARE_CHARS, sideBySide, wordDiff, type CompareOptions } from "../src/modules/tools/string-compare/logic";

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
  it("marks whole lines when two long lines differ too much", () => {
    const a = "a ".repeat(100_000);
    const b = "b ".repeat(100_000);
    const started = Date.now();
    expect(wordDiff(a, b)).toEqual({ left: [{ text: a, changed: true }], right: [{ text: b, changed: true }] });
    expect(Date.now() - started).toBeLessThan(5000);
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
