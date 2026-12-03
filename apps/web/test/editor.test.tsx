import type { KnowledgeFields } from "@devspace/shared";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { article, deferred, fail, json, mockApi, offline } from "./api";
import { markdownText, typeMarkdown } from "./markdownEditor";
import { renderAt } from "./render";

const taxonomy = { "GET /categories": json([]), "GET /tags": json([]) };
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const type = (name: string, value: string) => fireEvent.change(box(name), { target: { value } });
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const openExisting = async (handlers = {}) => {
  const server = mockApi({ ...taxonomy, "GET /admin/knowledge/k1": json(article()), ...handlers });
  const router = renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
  return { server, router };
};
const unload = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe("tạo bài", () => {
  it("slug theo title tới khi tự sửa, ô trống gửi null, tạo xong chuyển trang không hỏi", async () => {
    const confirm = vi.spyOn(window, "confirm");
    const server = mockApi({ ...taxonomy, "POST /admin/knowledge": json(article(), 201), "GET /admin/knowledge/k1": json(article()) });
    const router = renderAt("/admin/knowledge/new");
    await screen.findByRole("heading", { level: 1, name: "New article" });
    type("Title", "Gỡ lỗi Đệ quy");
    expect(box("Slug").value).toBe("go-loi-de-quy");
    type("Slug", "mine");
    type("Title", "Other");
    expect(box("Slug").value).toBe("mine");
    type("Source URL", "x"); type("Source URL", "");
    fireEvent.click(button("Save"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/knowledge/k1"));
    expect(server.sent("POST /admin/knowledge")[0]!.body).toEqual({
      title: "Other", slug: "mine", summary: "", type: "note", contentMarkdown: "", language: null,
      categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null,
    });
    expect(confirm).not.toHaveBeenCalled();
  });
  it("khóa form trong lúc tạo, tạo lỗi thì mở lại và giữ chữ", async () => {
    const slow = deferred();
    mockApi({ ...taxonomy, "POST /admin/knowledge": slow.handler });
    renderAt("/admin/knowledge/new");
    await screen.findByRole("heading", { level: 1, name: "New article" });
    type("Title", "A");
    const form = box("Title").closest("fieldset")!;
    fireEvent.click(button("Save"));
    await waitFor(() => expect(form.disabled).toBe(true));
    expect(button("Save").getAttribute("aria-busy")).toBe("true");
    await act(async () => slow.resolve(Response.json({ error: { code: "internal", message: "x" } }, { status: 500 })));
    await waitFor(() => expect(form.disabled).toBe(false));
    expect(button("Save").getAttribute("aria-busy")).toBe("false");
    expect(box("Title").value).toBe("A");
  });
  it("rời trang khi đang tạo thì không bị kéo lại", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const slow = deferred();
    mockApi({ ...taxonomy, "POST /admin/knowledge": slow.handler });
    const router = renderAt("/admin/knowledge/new");
    await screen.findByRole("heading", { level: 1, name: "New article" });
    type("Title", "A");
    fireEvent.click(button("Save"));
    await act(() => router.navigate("/settings"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/settings"));
    await act(async () => slow.resolve(Response.json(article(), { status: 201 })));
    expect(router.state.location.pathname).toBe("/settings");
  });
});

describe("sửa bài", () => {
  it("đổi title không đổi slug; Save gửi phiên bản và lần sau dùng phiên bản mới", async () => {
    const { server } = await openExisting({
      "PATCH /admin/knowledge/k1": ({ body }: { body: unknown }) =>
        Response.json(article({ updatedAt: 200 }, (body as { fields: KnowledgeFields }).fields)),
    });
    expect(button("Save").disabled).toBe(true);
    type("Title", "New");
    expect(box("Slug").value).toBe("hello");
    fireEvent.click(button("Save"));
    await screen.findByText("Saved");
    expect(button("Save").disabled).toBe(true);
    type("Title", "Newer");
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    expect(server.sent("PATCH /admin/knowledge/k1").map((c) => (c.body as { updatedAt: number }).updatedAt)).toEqual([100, 200]);
  });
  it("lỗi theo ô gắn với input", async () => {
    await openExisting({ "PATCH /admin/knowledge/k1": fail(409, "slug_taken", { slug: "Slug is already in use" }) });
    type("Slug", "taken");
    fireEvent.click(button("Save"));
    await screen.findByText("Slug is already in use");
    expect(box("Slug").getAttribute("aria-invalid")).toBe("true");
    expect(box("Slug").value).toBe("taken");
  });
  it.each([
    ["mất mạng", offline], ["401", fail(401, "unauthorized")], ["409", fail(409, "conflict")],
    ["413", fail(413, "content_too_large")], ["500", fail(500, "internal")],
  ])("Save lỗi (%s): giữ chữ, gửi lại được", async (_name, handler) => {
    await openExisting({ "PATCH /admin/knowledge/k1": handler });
    await typeMarkdown("typed text");
    fireEvent.click(button("Save"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(markdownText()).toBe("typed text");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    expect(unload()).toBe(true);
  });
  it("gõ tiếp khi đang Save: không bị đè, vẫn chưa lưu", async () => {
    const slow = deferred();
    const { server } = await openExisting({ "PATCH /admin/knowledge/k1": slow.handler });
    type("Title", "Sent");
    fireEvent.click(button("Save"));
    type("Title", "Typed later");
    await act(async () => slow.resolve(Response.json(article({ updatedAt: 200 }, { title: "Sent" }))));
    await screen.findByText("Saved");
    expect(box("Title").value).toBe("Typed later");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    expect(server.sent("PATCH /admin/knowledge/k1")[1]!.body).toMatchObject({ updatedAt: 200, fields: { title: "Typed later" } });
  });
  it.each([{ ctrlKey: true }, { metaKey: true }])("phím tắt %o lưu một lần", async (modifier) => {
    const slow = deferred();
    const { server } = await openExisting({ "PATCH /admin/knowledge/k1": slow.handler });
    type("Title", "New");
    expect(fireEvent.keyDown(window, { key: "s", ...modifier })).toBe(false);
    fireEvent.keyDown(window, { key: "s", ...modifier });
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(1));
    await act(async () => slow.resolve(Response.json(article({ updatedAt: 200 }, { title: "New" }))));
    expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(1);
  });
  it("cảnh báo khi rời trang chưa lưu", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { router } = await openExisting();
    expect(unload()).toBe(false);
    type("Title", "New");
    expect(unload()).toBe(true);
    await act(() => router.navigate("/settings"));
    expect(confirm).toHaveBeenCalledWith("Leave without saving? Your changes will be lost.");
    expect(router.state.location.pathname).toBe("/admin/knowledge/k1");
    expect(box("Title").value).toBe("New");
    confirm.mockReturnValue(true);
    await act(() => router.navigate("/settings"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/settings"));
  });
});

describe("tải editor", () => {
  it("bài không tồn tại", async () => {
    mockApi({ ...taxonomy, "GET /admin/knowledge/zz": fail(404, "not_found") });
    renderAt("/admin/knowledge/zz");
    expect(await screen.findByRole("heading", { level: 1, name: "Article not found" })).toBeTruthy();
  });
  it.each(["GET /admin/knowledge/k1", "GET /tags", "GET /categories"])("%s lỗi: thử lại được", async (key) => {
    const ok = { ...taxonomy, "GET /admin/knowledge/k1": json(article()) };
    const server = mockApi({ ...ok, [key]: offline });
    renderAt("/admin/knowledge/k1");
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
    server.routes[key] = ok[key as keyof typeof ok];
    fireEvent.click(retry);
    expect(await screen.findByRole("textbox", { name: "Title" })).toBeTruthy();
  });
});
