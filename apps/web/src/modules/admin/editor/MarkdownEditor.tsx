import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdownKeymap, markdownLanguage } from "@codemirror/lang-markdown";
import { defaultHighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Annotation, Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Marks a change that came in through `value`, so it is not reported back as typing. */
const External = Annotation.define<boolean>();

const theme = EditorView.theme({
  ".cm-content": { minHeight: "30rem", caretColor: "currentColor", fontFamily: "var(--font-mono)", padding: "0.5rem 0.75rem" },
  ".cm-scroller": { lineHeight: "1.6" },
});

// A disabled fieldset does not reach a contenteditable element.
const lock = (disabled: boolean) => [EditorState.readOnly.of(disabled), EditorView.editable.of(!disabled)];

interface Props {
  value: string;
  onChange(value: string): void;
  disabled: boolean;
  labelledBy: string;
  invalid: boolean;
  describedBy?: string;
  viewRef?: RefObject<EditorView | null>;
}

export function MarkdownEditor({ value, onChange, disabled, labelledBy, invalid, describedBy, viewRef }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const report = useRef(onChange);
  report.current = onChange;
  const [compartments] = useState(() => ({ lock: new Compartment(), attributes: new Compartment() }));
  const attributes = () =>
    EditorView.contentAttributes.of({
      "aria-labelledby": labelledBy,
      "aria-invalid": String(invalid),
      ...(describedBy && { "aria-describedby": describedBy }),
    });

  useLayoutEffect(() => {
    const created = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          // No Tab binding: Tab must still leave the editor.
          keymap.of([...markdownKeymap, ...defaultKeymap, ...historyKeymap]),
          // The language alone (GFM): markdown() would also bundle the HTML, CSS and JavaScript parsers.
          markdownLanguage,
          syntaxHighlighting(defaultHighlightStyle),
          EditorView.lineWrapping,
          // The caret stays below the sticky header and editor bar.
          EditorView.scrollMargins.of(() => ({ top: 136 })),
          theme,
          compartments.lock.of(lock(disabled)),
          compartments.attributes.of(attributes()),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !update.transactions.some((tr) => tr.annotation(External))) {
              report.current(update.state.doc.toString());
            }
          }),
        ],
      }),
    });
    view.current = created;
    if (viewRef) viewRef.current = created;
    return () => {
      created.destroy();
      view.current = null;
      if (viewRef) viewRef.current = null;
    };
    // Created once: the effects below carry later changes into it.
  }, []);

  // A layout effect, so no keystroke can fall between a render and this and be overwritten by older text.
  useLayoutEffect(() => {
    const current = view.current!;
    // The editor stores line breaks as "\n" whatever the text used.
    const next = value.replace(/\r\n?/g, "\n");
    const doc = current.state.doc.toString();
    if (next === doc) return;
    current.dispatch({
      changes: { from: 0, to: doc.length, insert: next },
      selection: { anchor: Math.min(current.state.selection.main.head, next.length) },
      annotations: External.of(true),
    });
  }, [value]);

  useEffect(() => {
    view.current!.dispatch({ effects: compartments.lock.reconfigure(lock(disabled)) });
  }, [disabled]);
  useEffect(() => {
    view.current!.dispatch({ effects: compartments.attributes.reconfigure(attributes()) });
  }, [labelledBy, invalid, describedBy]);

  return <div ref={host} className="markdown-editor" />;
}
