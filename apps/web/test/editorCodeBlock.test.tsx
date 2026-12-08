import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MarkdownEditor } from "../src/modules/admin/editor/MarkdownEditor";

vi.mock("mermaid", () => ({
  default: { initialize: vi.fn(), render: vi.fn(async () => ({ svg: "<svg data-testid='diagram'></svg>" })) },
}));

const open = async (value: string) => {
  render(<MarkdownEditor value={value} onChange={() => {}} disabled={false} labelledBy="l" invalid={false} />);
  return (await screen.findByLabelText("Code language")) as HTMLSelectElement;
};

describe("khối code trong editor", () => {
  it("không chặn bấm chuột vào mục của dropdown ngôn ngữ", async () => {
    const select = await open("```\na\n```");
    // ProseMirror handling this event calls preventDefault in a real browser, and the option is then not picked.
    // jsdom has no layout, so the sign that ProseMirror handled it is that it asked what is under the pointer.
    const underPointer = vi.fn(() => null);
    document.elementFromPoint = underPointer;
    fireEvent.mouseDown(select.options[1]!);
    expect(underPointer).not.toHaveBeenCalled();
  });
  it("có mục Mermaid và vẽ sơ đồ", async () => {
    const select = await open("```mermaid\nflowchart LR\n  A --> B\n```");
    expect(select.value).toBe("mermaid");
    expect([...select.options].filter((option) => option.value === "mermaid")).toHaveLength(1);
    expect(await screen.findByTestId("diagram")).toBeTruthy();
  });
});
