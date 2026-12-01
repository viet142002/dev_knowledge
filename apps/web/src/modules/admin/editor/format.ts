import { EditorSelection, type ChangeSpec, type EditorState, type Line, type TransactionSpec } from "@codemirror/state";

export type FormatAction = "bold" | "italic" | "heading" | "link" | "list" | "table" | "code";

const TABLE = "| Column 1 | Column 2 |\n| --- | --- |\n|  |  |\n";

/** The change a toolbar button makes to the main selection. */
export function format(state: EditorState, action: FormatAction, language = ""): TransactionSpec {
  const { from, to } = state.selection.main;
  const selected = state.sliceDoc(from, to);

  /** Replaces the selection, then selects `length` characters starting `offset` into the new text. */
  const replace = (text: string, offset: number, length: number): TransactionSpec => ({
    changes: { from, to, insert: text },
    selection: EditorSelection.range(from + offset, from + offset + length),
  });
  const wrap = (mark: string, placeholder: string) => {
    const body = selected || placeholder;
    return replace(mark + body + mark, mark.length, body.length);
  };
  /** Like `replace`, starting on a new line. */
  const block = (text: string, offset: number, length: number) => {
    const lead = from > state.doc.lineAt(from).from ? "\n" : "";
    return replace(lead + text, lead.length + offset, length);
  };
  /** Changes the start of every line the selection reaches into. */
  const lines = (change: (line: Line) => ChangeSpec): TransactionSpec => {
    const end = state.doc.lineAt(to);
    // A selection stopping at the very start of a line has not reached into it.
    const last = to > from && to === end.from ? end.number - 1 : end.number;
    const changes: ChangeSpec[] = [];
    for (let n = state.doc.lineAt(from).number; n <= last; n++) changes.push(change(state.doc.line(n)));
    const set = state.changes(changes);
    return { changes: set, selection: state.selection.map(set, 1) };
  };

  switch (action) {
    case "bold":
      return wrap("**", "bold text");
    case "italic":
      return wrap("_", "italic text");
    case "link": {
      const label = selected || "link text";
      return replace(`[${label}](url)`, label.length + 3, 3);
    }
    case "heading":
      return lines((line) => ({
        from: line.from,
        to: line.from + (/^#{1,6}[ \t]*/.exec(line.text)?.[0].length ?? 0),
        insert: "## ",
      }));
    case "list":
      return lines((line) => (line.text.startsWith("- ") ? [] : { from: line.from, insert: "- " }));
    case "table":
      return block(TABLE, 2, "Column 1".length);
    case "code": {
      // The fence must be longer than any run of backticks inside it.
      const longest = Math.max(2, ...[...selected.matchAll(/`+/g)].map((match) => match[0].length));
      const fence = "`".repeat(longest + 1);
      const open = `${fence}${language}\n`;
      const body = selected.replace(/\n$/, "");
      return block(`${open}${body}\n${fence}\n`, open.length, body.length);
    }
  }
}
