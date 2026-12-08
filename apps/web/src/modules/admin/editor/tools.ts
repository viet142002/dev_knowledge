import type { ChainedCommands, Editor } from "@tiptap/core";

export interface Tool {
  title: string;
  /** What the button shows; the title when absent. */
  label?: string;
  /** Extra words the "/" filter matches, so "h1" finds Heading 1. */
  keywords: string;
  /** Adds a block instead of changing the selection, so the selection bar leaves it out. */
  insert?: true;
  active(editor: Editor): boolean;
  run(chain: ChainedCommands): ChainedCommands;
}

/** The one list behind both the "/" bar and the bar over a selection. */
export const TOOLS: Tool[] = [
  { title: "Bold", label: "B", keywords: "b strong", active: (e) => e.isActive("bold"), run: (c) => c.toggleBold() },
  { title: "Italic", label: "I", keywords: "i em", active: (e) => e.isActive("italic"), run: (c) => c.toggleItalic() },
  { title: "Text", keywords: "paragraph plain", active: (e) => e.isActive("paragraph"), run: (c) => c.setParagraph() },
  { title: "Heading 1", keywords: "h1 title", active: (e) => e.isActive("heading", { level: 1 }), run: (c) => c.setHeading({ level: 1 }) },
  { title: "Heading 2", keywords: "h2 subtitle", active: (e) => e.isActive("heading", { level: 2 }), run: (c) => c.setHeading({ level: 2 }) },
  { title: "Heading 3", keywords: "h3", active: (e) => e.isActive("heading", { level: 3 }), run: (c) => c.setHeading({ level: 3 }) },
  { title: "Bulleted list", keywords: "ul unordered", active: (e) => e.isActive("bulletList"), run: (c) => c.toggleBulletList() },
  { title: "Numbered list", keywords: "ol ordered", active: (e) => e.isActive("orderedList"), run: (c) => c.toggleOrderedList() },
  { title: "To-do list", keywords: "task checkbox", active: (e) => e.isActive("taskList"), run: (c) => c.toggleTaskList() },
  { title: "Quote", keywords: "blockquote", active: (e) => e.isActive("blockquote"), run: (c) => c.toggleBlockquote() },
  { title: "Code Block", keywords: "code pre", active: (e) => e.isActive("codeBlock"), run: (c) => c.setCodeBlock() },
  {
    title: "Link",
    keywords: "url href",
    // The bar over a selection has its own Link button.
    insert: true,
    active: () => false,
    // Inserts a selected placeholder, then asks that bar for its URL field.
    run: (c) =>
      c.insertContent("link").command(({ tr, view, commands }) => {
        view.dom.dispatchEvent(new CustomEvent("editor:link"));
        return commands.setTextSelection({ from: tr.selection.from - 4, to: tr.selection.from });
      }),
  },
  {
    title: "Table",
    keywords: "grid",
    insert: true,
    active: () => false,
    run: (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
  },
  { title: "Divider", keywords: "hr rule line", insert: true, active: () => false, run: (c) => c.setHorizontalRule() },
];
