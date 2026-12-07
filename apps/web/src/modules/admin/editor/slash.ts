import { Extension } from "@tiptap/core";
import { ReactRenderer } from "@tiptap/react";
import Suggestion from "@tiptap/suggestion";
import { SlashMenu, type SlashMenuHandle } from "./SlashMenu";
import { TOOLS, type Tool } from "./tools";

/** The tools that match what was typed after "/". */
export function slashItems(query: string): Tool[] {
  const q = query.trim().toLowerCase();
  return TOOLS.filter((tool) => `${tool.title} ${tool.keywords}`.toLowerCase().includes(q));
}

/** Puts the menu next to the caret, below it unless there is no room. */
function place(element: HTMLElement, rect: DOMRect | null | undefined) {
  if (!rect) return;
  const below = innerHeight - rect.bottom;
  element.style.position = "fixed";
  element.style.zIndex = "50";
  element.style.left = `${Math.min(rect.left, innerWidth - 250)}px`;
  if (below < 300 && rect.top > below) {
    element.style.bottom = `${innerHeight - rect.top + 4}px`;
    element.style.top = "auto";
  } else {
    element.style.top = `${rect.bottom + 4}px`;
    element.style.bottom = "auto";
  }
}

/** Typing "/" opens a bar of formats and blocks, so the editor needs no toolbar. */
export const SlashCommand = Extension.create({
  name: "slashCommand",
  addProseMirrorPlugins() {
    return [
      Suggestion<Tool, Tool>({
        editor: this.editor,
        char: "/",
        // Not inside code, where "/" is just a character.
        allow: ({ state, range }) => !state.doc.resolve(range.from).parent.type.spec.code,
        items: ({ query }) => slashItems(query),
        command: ({ editor, range, props }) => props.run(editor.chain().focus().deleteRange(range)).run(),
        render: () => {
          let menu: ReactRenderer<SlashMenuHandle> | undefined;
          return {
            onStart(props) {
              menu = new ReactRenderer(SlashMenu, { props, editor: props.editor });
              document.body.append(menu.element);
              place(menu.element, props.clientRect?.());
            },
            onUpdate(props) {
              menu?.updateProps(props);
              place(menu!.element, props.clientRect?.());
            },
            onKeyDown: (props) => menu?.ref?.onKeyDown(props) ?? false,
            onExit() {
              menu?.element.remove();
              menu?.destroy();
              menu = undefined;
            },
          };
        },
      }),
    ];
  },
});
