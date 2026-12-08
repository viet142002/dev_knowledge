import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";

// Plain prose is left alone: as Markdown its single line breaks would be joined.
const MARKDOWN = /^ {0,3}(#{1,6} |[-*+] |\d+\. |> |```|~~~|\|.*\|)|\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)/m;

/** Pasted Markdown becomes blocks instead of literal "#" and "**". */
export const MarkdownPaste = Extension.create({
  name: "markdownPaste",
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        props: {
          handlePaste(view, event) {
            const data = event.clipboardData;
            const text = data?.getData("text/plain").replace(/\r\n?/g, "\n");
            if (!text || view.state.selection.$from.parent.type.spec.code || !MARKDOWN.test(text)) return false;
            // HTML from a web page already carries its formatting. VS Code's HTML is only syntax colours.
            const vscode = data!.getData("vscode-editor-data");
            if (vscode ? !/"mode":"(markdown|plaintext)"/.test(vscode) : data!.getData("text/html")) return false;
            return editor.commands.insertContent(text, { contentType: "markdown" });
          },
        },
      }),
    ];
  },
});
