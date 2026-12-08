import { PROGRAMMING_LANGUAGES } from "@devspace/shared";
import CodeBlock from "@tiptap/extension-code-block";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { displayName, SELECT } from "../../../ui";
import { highlight, resolveLanguage, type Token } from "../../markdown/highlight";
import { Mermaid } from "../../markdown/Mermaid";

const key = new PluginKey<DecorationSet>("codeHighlight");
const MAX_CACHED = 100;
/** The tokens of code already highlighted, by language and text. */
const cache = new Map<string, Token[][]>();
const asked = new Set<string>();

const cacheKey = (language: string, code: string) => `${language}\0${code}`;

function codeBlocks(doc: Node) {
  const found: { pos: number; code: string; language: NonNullable<ReturnType<typeof resolveLanguage>> }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "codeBlock") return;
    const language = resolveLanguage(node.attrs.language);
    if (language) found.push({ pos, code: node.textContent, language });
  });
  return found;
}

function decorate(doc: Node): DecorationSet {
  const decorations: Decoration[] = [];
  for (const { pos, code, language } of codeBlocks(doc)) {
    const lines = cache.get(cacheKey(language, code));
    if (!lines) continue;
    let at = pos + 1;
    lines.forEach((line, row) => {
      if (row > 0) at += 1; // the line break
      for (const token of line) {
        const to = at + token.content.length;
        const style = Object.entries(token.htmlStyle ?? {}).map(([name, value]) => `${name}:${value}`).join(";");
        if (style && to > at) decorations.push(Decoration.inline(at, to, { style }));
        at = to;
      }
    });
  }
  return DecorationSet.create(doc, decorations);
}

/** Colours the code in the editor the way the published article shows it, with the same highlighter. */
const highlighting = new Plugin<DecorationSet>({
  key,
  state: {
    init: (_, { doc }) => decorate(doc),
    // Between two highlights the old colours move with the text, so typing does not flash plain.
    apply: (tr, old) => (tr.getMeta(key) ? decorate(tr.doc) : old.map(tr.mapping, tr.doc)),
  },
  props: { decorations: (state) => key.getState(state) },
  view: () => {
    const request = (view: import("@tiptap/pm/view").EditorView) => {
      for (const { code, language } of codeBlocks(view.state.doc)) {
        const id = cacheKey(language, code);
        if (cache.has(id) || asked.has(id)) continue;
        asked.add(id);
        highlight(code, language).then(
          (lines) => {
            if (cache.size >= MAX_CACHED) cache.clear();
            cache.set(id, lines);
            if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(key, true).setMeta("addToHistory", false));
          },
          () => {}, // The plain text stays.
        ).finally(() => asked.delete(id));
      }
    };
    return { update: request };
  },
});

function CodeBlockView({ node, updateAttributes, editor }: NodeViewProps) {
  const current = (node.attrs.language as string | null) ?? "";
  const value = resolveLanguage(current) ?? current;
  const known = PROGRAMMING_LANGUAGES.includes(value as (typeof PROGRAMMING_LANGUAGES)[number]);
  return (
    <NodeViewWrapper className="code-block overflow-hidden rounded-lg">
      <div contentEditable={false} className="flex items-center bg-surface py-1 pr-1 pl-2">
        <select
          aria-label="Code language"
          value={value}
          disabled={!editor.isEditable}
          onChange={(event) => updateAttributes({ language: event.target.value || null })}
          className={`${SELECT} !w-auto !border-0 !bg-transparent !py-0.5 text-xs text-muted`}
        >
          <option value="">Plain text</option>
          {/* A language the list does not know is kept, not silently changed. */}
          {value && !known && value !== "mermaid" && <option value={value}>{value}</option>}
          {PROGRAMMING_LANGUAGES.map((name) => (
            <option key={name} value={name}>{displayName(name)}</option>
          ))}
          {/* Not a programming language: the article draws it, and an article cannot be filed under it. */}
          <option value="mermaid">Mermaid</option>
        </select>
      </div>
      <pre>
        <NodeViewContent<"code"> as="code" />
      </pre>
      {value === "mermaid" && node.textContent.trim() && (
        <div contentEditable={false}>
          <Mermaid code={node.textContent} fallback={<p className="text-xs text-muted">No diagram: check the syntax.</p>} />
        </div>
      )}
    </NodeViewWrapper>
  );
}

export const EditorCodeBlock = CodeBlock.extend({
  // Tiptap keeps ProseMirror out of a <select> but not out of its options, which a styled dropdown makes clickable.
  addNodeView: () =>
    ReactNodeViewRenderer(CodeBlockView, {
      stopEvent: ({ event }) => event.target instanceof Element && event.target.closest("select") !== null,
    }),
  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), highlighting];
  },
});
