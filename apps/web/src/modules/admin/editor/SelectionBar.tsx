import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { INPUT } from "../../../ui";
import { safeUrl } from "../../markdown/urls";
import { TOOLS } from "./tools";

const BUTTON = "rounded-sm px-2.5 py-1.5 text-sm whitespace-nowrap hover:bg-surface";
const PRESSED = "bg-surface text-accent";

/** What a person types for a link, as a URL: "example.com" gets https://. */
export function toHref(input: string): string {
  const text = input.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(text) || /^[/#]/.test(text) ? text : `https://${text}`;
}

function LinkForm({ editor, close }: { editor: Editor; close(): void }) {
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const done = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = input.current!.value.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!text) chain.unsetLink().run();
    else {
      const href = toHref(text);
      if (!safeUrl(href, "href")) return setInvalid(true);
      chain.setLink({ href }).run();
    }
    close();
  };

  return (
    <form onSubmit={done} className="flex items-center gap-1 p-1">
      <input
        ref={input}
        type="text"
        aria-label="Link URL"
        aria-invalid={invalid}
        placeholder="Paste or type a link"
        defaultValue={editor.getAttributes("link").href ?? ""}
        onChange={() => setInvalid(false)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          close();
          editor.commands.focus();
        }}
        className={`${INPUT} !w-64 !py-1 text-sm`}
      />
      <button type="submit" className={BUTTON}>
        Apply
      </button>
      {editor.isActive("link") && (
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            close();
          }}
          className={BUTTON}
        >
          Remove
        </button>
      )}
    </form>
  );
}

const SELECTION_TOOLS = TOOLS.filter((tool) => !tool.insert);

/** The bar over selected text: the same formats as "/", and a link. Ctrl+K opens the link field. */
export function SelectionBar({ editor }: { editor: Editor }) {
  const [linking, setLinking] = useState(false);
  const pressed = useEditorState({
    editor,
    selector: ({ editor }) => [...SELECTION_TOOLS.map((tool) => tool.active(editor)), editor.isActive("link")],
    equalityFn: (a, b) => a!.every((value, i) => value === b![i]),
  });

  useEffect(() => {
    const open = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "k") return;
      if (editor.state.selection.empty && !editor.isActive("link")) return;
      event.preventDefault();
      setLinking(true);
    };
    const fromSlash = () => setLinking(true);
    editor.view.dom.addEventListener("keydown", open);
    editor.view.dom.addEventListener("editor:link", fromSlash);
    return () => {
      editor.view.dom.removeEventListener("keydown", open);
      editor.view.dom.removeEventListener("editor:link", fromSlash);
    };
  }, [editor]);

  return (
    <BubbleMenu
      editor={editor}
      // Inside code blocks the language picker is the only control.
      shouldShow={({ editor, state }) => editor.isEditable && !state.selection.empty && !editor.isActive("codeBlock")}
      options={{
        // The field mounts before the bar is on screen after "/link", so its own focus comes too early.
        onShow: () => document.querySelector<HTMLInputElement>('input[aria-label="Link URL"]')?.focus(),
        onHide: () => setLinking(false),
      }}
      className="rounded-md bg-canvas shadow-lg ring-1 ring-line"
    >
      {linking ? (
        <LinkForm editor={editor} close={() => setLinking(false)} />
      ) : (
        <div role="toolbar" aria-label="Format selection" className="flex max-w-[34rem] flex-wrap items-center gap-0.5 p-1">
          {SELECTION_TOOLS.slice(0, 2).map((tool, i) => (
            <button
              key={tool.title}
              type="button"
              aria-label={tool.title}
              aria-pressed={pressed![i]}
              // mousedown, not click: the selection must stay.
              onMouseDown={(event) => {
                event.preventDefault();
                tool.run(editor.chain().focus()).run();
              }}
              className={`${BUTTON} ${tool.title === "Bold" ? "font-bold" : "italic"} ${pressed![i] ? PRESSED : ""}`}
            >
              {tool.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={pressed![SELECTION_TOOLS.length]}
            onMouseDown={(event) => {
              event.preventDefault();
              setLinking(true);
            }}
            className={`${BUTTON} ${pressed![SELECTION_TOOLS.length] ? PRESSED : ""}`}
          >
            Link
          </button>
          {SELECTION_TOOLS.slice(2).map((tool, i) => (
            <button
              key={tool.title}
              type="button"
              aria-pressed={pressed![i + 2]}
              onMouseDown={(event) => {
                event.preventDefault();
                tool.run(editor.chain().focus()).run();
              }}
              className={`${BUTTON} ${pressed![i + 2] ? PRESSED : ""}`}
            >
              {tool.label ?? tool.title}
            </button>
          ))}
        </div>
      )}
    </BubbleMenu>
  );
}
