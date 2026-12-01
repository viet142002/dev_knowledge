import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { article, deferred, fail, json, mockApi } from "./api";
import { editorBox, editorView, markdownText, typeMarkdown } from "./markdownEditor";
import { renderAt } from "./render";

const taxonomy = { "GET /categories": json([]), "GET /tags": json([]) };
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const open = async (initial = article(), handlers = {}) => {
  const server = mockApi({ ...taxonomy, "GET /admin/knowledge/k1": json(initial), ...handlers });
  renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
  return server;
};
const sentContent = (server: ReturnType<typeof mockApi>) =>
  (server.sent("PATCH /admin/knowledge/k1").at(-1)!.body as { fields: { contentMarkdown: string } }).fields.contentMarkdown;

describe("editor Markdown", () => {
  it("hiện nội dung đã lưu; sửa thì lưu được bằng Ctrl+S trong editor", async () => {
    const server = await open(article(), { "PATCH /admin/knowledge/k1": json(article({ updatedAt: 200 }, { contentMarkdown: "# New" })) });
    expect(markdownText()).toBe("Body");
    expect(button("Save").disabled).toBe(true);
    await typeMarkdown("# New");
    expect(button("Save").disabled).toBe(false);
    fireEvent.keyDown(editorBox(), { key: "s", ctrlKey: true });
    await waitFor(() => expect(sentContent(server)).toBe("# New"));
    await screen.findByText("Saved");
  });
  it("nội dung CRLF mở lên không bị coi là chưa lưu", async () => {
    await open(article({}, { contentMarkdown: "a\r\nb" }));
    expect(markdownText()).toBe("a\nb");
    expect(button("Save").disabled).toBe(true);
  });
  it("Discard và Load latest thay nội dung trong editor", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const server = await open(article({ status: "published", hasDraft: true }), {
      "DELETE /admin/knowledge/k1/draft": json(article({ status: "published", updatedAt: 90 }, { contentMarkdown: "Live" })),
      "PATCH /admin/knowledge/k1": fail(409, "conflict"),
    });
    fireEvent.click(button("Discard changes"));
    await waitFor(() => expect(markdownText()).toBe("Live"));
    await typeMarkdown("Local");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    server.routes["GET /admin/knowledge/k1"] = json(article({ updatedAt: 300 }, { contentMarkdown: "Remote" }));
    fireEvent.click(await screen.findByRole("button", { name: "Load latest version" }));
    await waitFor(() => expect(markdownText()).toBe("Remote"));
  });
  it("gõ tiếp khi đang Save không bị phản hồi đè", async () => {
    const slow = deferred();
    await open(article(), { "PATCH /admin/knowledge/k1": slow.handler });
    await typeMarkdown("sent");
    fireEvent.click(button("Save"));
    await typeMarkdown("typed later");
    await act(async () => slow.resolve(Response.json(article({ updatedAt: 200 }, { contentMarkdown: "sent" }))));
    await screen.findByText("Saved");
    expect(markdownText()).toBe("typed later");
  });
  it("khóa trong lúc tạo bài", async () => {
    const slow = deferred();
    mockApi({ ...taxonomy, "POST /admin/knowledge": slow.handler });
    renderAt("/admin/knowledge/new");
    await screen.findByRole("heading", { level: 1, name: "New article" });
    expect(editorBox().getAttribute("contenteditable")).toBe("true");
    fireEvent.click(button("Save"));
    await waitFor(() => expect(editorBox().getAttribute("contenteditable")).toBe("false"));
    await act(async () => slow.resolve(Response.json({ error: { code: "internal", message: "x" } }, { status: 500 })));
    await waitFor(() => expect(editorBox().getAttribute("contenteditable")).toBe("true"));
  });
  it("lỗi nội dung gắn với editor", async () => {
    await open(article(), { "PATCH /admin/knowledge/k1": fail(400, "validation", { contentMarkdown: "Content is required" }) });
    await typeMarkdown(" ");
    fireEvent.click(button("Save"));
    const message = await screen.findByText("Content is required");
    expect(editorBox().getAttribute("aria-invalid")).toBe("true");
    expect(editorBox().getAttribute("aria-describedby")).toBe(message.id);
  });
  it("Enter ở cuối mục danh sách tạo mục tiếp theo", async () => {
    await open(article({}, { contentMarkdown: "- a" }));
    act(() => editorView().dispatch({ selection: { anchor: 3 } }));
    fireEvent.keyDown(editorBox(), { key: "Enter", keyCode: 13 });
    expect(markdownText()).toBe("- a\n- ");
  });
  it("bấm nhãn thì focus editor", async () => {
    await open();
    fireEvent.click(screen.getByText("Content (Markdown)"));
    expect(document.activeElement).toBe(editorBox());
  });
});
