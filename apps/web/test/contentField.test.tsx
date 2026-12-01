import { EditorSelection } from "@codemirror/state";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { article, fail, json, mockApi } from "./api";
import { editorView, markdownText, typeMarkdown } from "./markdownEditor";
import { renderAt } from "./render";

const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const open = async (handlers = {}) => {
  const server = mockApi({ "GET /categories": json([]), "GET /tags": json([]), "GET /admin/knowledge/k1": json(article()), ...handlers });
  renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
  return server;
};
const hidden = () => document.querySelector(".cm-editor")!.closest("[hidden]") !== null;

describe("chế độ xem và toolbar", () => {
  it("Preview hiện nội dung chưa lưu và giữ editor", async () => {
    await open();
    await typeMarkdown("## Xem thử");
    fireEvent.click(button("Preview"));
    expect(await screen.findByRole("heading", { level: 2, name: /Xem thử/ })).toBeTruthy();
    expect(hidden()).toBe(true);
    expect(button("Bold").disabled).toBe(true);
    fireEvent.click(button("Edit"));
    expect(hidden()).toBe(false);
    expect(markdownText()).toBe("## Xem thử");
  });
  it("Split hiện cả hai và cập nhật theo chữ gõ", async () => {
    await open();
    fireEvent.click(button("Split"));
    await typeMarkdown("**live**");
    expect(hidden()).toBe(false);
    await waitFor(() => expect(document.querySelector(".markdown strong")?.textContent).toBe("live"));
    expect(button("Split").getAttribute("aria-pressed")).toBe("true");
  });
  it("preview rỗng", async () => {
    await open();
    await typeMarkdown("");
    fireEvent.click(button("Preview"));
    expect(await screen.findByText("Nothing to preview.")).toBeTruthy();
  });
  it("toolbar sửa vùng chọn, đánh dấu chưa lưu, không gửi form", async () => {
    const server = await open();
    act(() => editorView().dispatch({ selection: EditorSelection.range(0, 4) }));
    fireEvent.click(button("Bold"));
    expect(markdownText()).toBe("**Body**");
    expect(button("Save").disabled).toBe(false);
    expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(0);
    expect(document.activeElement).toBe(editorView().contentDOM);
    fireEvent.change(screen.getByRole("combobox", { name: "Code language" }), { target: { value: "typescript" } });
    fireEvent.click(button("Code block"));
    expect(markdownText()).toContain("```typescript\n");
  });
  it("Markdown làm renderer sập: chữ còn nguyên và vẫn lưu được", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deep = `${"> ".repeat(20_000)}x`;
    const server = await open({ "PATCH /admin/knowledge/k1": json(article({ updatedAt: 200 }, { contentMarkdown: deep })) });
    await typeMarkdown(deep);
    fireEvent.click(button("Preview"));
    expect((await screen.findByRole("alert")).textContent).toContain("could not be formatted");
    fireEvent.click(button("Edit"));
    expect(markdownText()).toBe(deep);
    fireEvent.click(button("Save"));
    await screen.findByText("Saved");
    expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(1);
  }, 60_000);
  it("Split đợi ngừng gõ rồi mới render lại", async () => {
    await open();
    fireEvent.click(button("Split"));
    await waitFor(() => expect(document.querySelector(".markdown")).not.toBeNull());
    await typeMarkdown("**later**");
    expect(document.querySelector(".markdown strong")).toBeNull();
    await waitFor(() => expect(document.querySelector(".markdown strong")?.textContent).toBe("later"));
  });
  it("lỗi nội dung vẫn thấy khi Preview", async () => {
    await open({ "PATCH /admin/knowledge/k1": fail(413, "content_too_large", { contentMarkdown: "Too large" }) });
    await typeMarkdown("x");
    fireEvent.click(button("Preview"));
    fireEvent.click(button("Save"));
    expect((await screen.findByText("Too large")).closest("[hidden]")).toBeNull();
  });
});
