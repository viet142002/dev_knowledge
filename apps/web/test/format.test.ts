import { EditorSelection, EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { format, type FormatAction } from "../src/modules/admin/editor/format";

/** "|" marks the selection ends. */
const run = (marked: string, action: FormatAction, language?: string) => {
  const from = marked.indexOf("|");
  const last = marked.lastIndexOf("|");
  const to = last === from ? from : last - 1;
  // A table's own pipes are not markers: tests with them pass no marker pairs.
  const state = EditorState.create({ doc: marked.replaceAll("|", ""), selection: EditorSelection.range(from, to) });
  const next = state.update(format(state, action, language)).state;
  const { from: a, to: b } = next.selection.main;
  return { doc: next.doc.toString(), selected: next.sliceDoc(a, b) };
};

describe("format", () => {
  it.each<[string, FormatAction, string, string]>([
    ["a |b| c", "bold", "a **b** c", "b"],
    ["|", "bold", "**bold text**", "bold text"],
    ["|b|", "italic", "_b_", "b"],
    ["see |docs|", "link", "see [docs](url)", "url"],
    ["|", "link", "[link text](url)", "url"],
  ])("%j %s", (input, action, doc, selected) => expect(run(input, action)).toEqual({ doc, selected }));
  it("heading cho mọi dòng, thay cấp cũ", () => expect(run("|# a\nb|\nc", "heading").doc).toBe("## a\n## b\nc"));
  it("list không lặp dấu", () => expect(run("|- a\nb|", "list").doc).toBe("- a\n- b"));
  it("dòng chỉ chạm ở đầu thì không đổi", () => expect(run("|a\n|b", "list").doc).toBe("- a\nb"));
  it("table bắt đầu dòng mới", () =>
    expect(run("x|", "table").doc).toBe("x\n| Column 1 | Column 2 |\n| --- | --- |\n|  |  |\n"));
  it("table giữa dòng giữ chữ phía sau ở dòng riêng", () =>
    expect(run("a|b", "table").doc).toBe("a\n| Column 1 | Column 2 |\n| --- | --- |\n|  |  |\nb"));
  it("code block có ngôn ngữ", () => expect(run("|a = 1|", "code", "python").doc).toBe("```python\na = 1\n```\n"));
  it("rào dài hơn backtick bên trong", () => expect(run("|```js\n```|", "code").doc).toBe("````\n```js\n```\n````\n"));
});
