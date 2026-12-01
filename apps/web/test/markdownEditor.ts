import { EditorView } from "@codemirror/view";
import { act, screen } from "@testing-library/react";

export const editorBox = () => screen.getByRole("textbox", { name: "Content (Markdown)" });
export const editorView = () => EditorView.findFromDOM(editorBox())!;
export const markdownText = () => editorView().state.doc.toString();
export const typeMarkdown = (text: string) => act(() => {
  const view = editorView();
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, userEvent: "input" });
});
