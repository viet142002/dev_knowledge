import { Markdown } from "@tiptap/markdown";
import { Placeholder } from "@tiptap/extensions";
import { Image } from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef } from "react";
import { safeUrl } from "../../markdown/urls";
import { EditorCodeBlock } from "./codeBlock";
import { MarkdownPaste } from "./markdownPaste";
import { SelectionBar } from "./SelectionBar";
import { SlashCommand } from "./slash";

const extensions = [
  StarterKit.configure({
    // Markdown has no underline.
    underline: false,
    codeBlock: false,
    link: { openOnClick: false, isAllowedUri: (url) => safeUrl(url, "href") !== "" },
  }),
  EditorCodeBlock,
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit,
  Image,
  Markdown,
  MarkdownPaste,
  Placeholder.configure({ placeholder: "Write, or type “/” for blocks" }),
  SlashCommand,
];

interface Props {
  /** The article as Markdown. */
  value: string;
  onChange(value: string): void;
  disabled: boolean;
  labelledBy: string;
  invalid: boolean;
  describedBy?: string;
}

/** A block editor that reads and writes Markdown. It looks like the published article: it uses the same `.markdown` styles. */
export function MarkdownEditor({ value, onChange, disabled, labelledBy, invalid, describedBy }: Props) {
  const report = useRef(onChange);
  report.current = onChange;
  // The Markdown last reported or loaded: a `value` equal to it is the editor's own and must not be loaded back.
  const known = useRef(value);
  const attributes = {
    class: "markdown",
    role: "textbox",
    "aria-multiline": "true",
    "aria-labelledby": labelledBy,
    "aria-invalid": String(invalid),
    ...(describedBy && { "aria-describedby": describedBy }),
  };

  const editor = useEditor({
    extensions,
    content: value,
    contentType: "markdown",
    editable: !disabled,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes },
    onUpdate({ editor }) {
      // The serializer ends the text with blank lines.
      known.current = editor.getMarkdown().trimEnd();
      report.current(known.current);
    },
  });

  useEffect(() => {
    if (value === known.current) return;
    known.current = value;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
  }, [editor, value]);
  useEffect(() => {
    editor.setEditable(!disabled, false);
  }, [editor, disabled]);
  useEffect(() => {
    editor.setOptions({ editorProps: { attributes } });
  }, [editor, labelledBy, invalid, describedBy]);

  return (
    <div className="markdown-editor">
      <EditorContent editor={editor} />
      <SelectionBar editor={editor} />
    </div>
  );
}
