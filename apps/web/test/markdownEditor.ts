import type { Editor } from "@tiptap/core";
import { act, screen } from "@testing-library/react";

export const editorBox = () => screen.getByRole("textbox", { name: "Content (Markdown)" });
/** Tiptap leaves its editor on the DOM element. */
export const tiptap = () => (editorBox() as HTMLElement & { editor: Editor }).editor;
export const markdownText = () => tiptap().getMarkdown().trimEnd();
export const typeMarkdown = (text: string) =>
  act(() => {
    tiptap().chain().setContent(text, { contentType: "markdown" }).run();
  });
