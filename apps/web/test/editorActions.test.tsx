import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { article, deferred, fail, json, mockApi, noContent, pageOf } from "./api";
import { renderAt } from "./render";

const published = article({ status: "published", hasDraft: true, publishedAt: 50, publishedSlug: "hello" });
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const type = (name: string, value: string) => fireEvent.change(box(name), { target: { value } });
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const queryButton = (name: string) => screen.queryByRole("button", { name });
const open = async (initial = article(), handlers = {}) => {
  const server = mockApi({
    "GET /categories": json([]), "GET /tags": json([]), "GET /admin/knowledge/k1": json(initial), ...handlers,
  });
  const router = renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
  return { server, router };
};
const version = (call: { body: unknown }) => (call.body as { updatedAt: number }).updatedAt;

describe("vòng đời", () => {
  it("Publish chậm không làm nút Save quay", async () => {
    await open(article(), { "POST /admin/knowledge/k1/publish": deferred().handler });
    fireEvent.click(button("Publish"));
    await waitFor(() => expect(button("Publish").disabled).toBe(true));
    expect(button("Save").getAttribute("aria-busy")).toBe("false");
  });
  it("bản nháp: có Publish, không có Unpublish và Discard", async () => {
    const { server } = await open(article(), {
      "POST /admin/knowledge/k1/publish": json(article({ status: "published", updatedAt: 200 })),
    });
    expect(queryButton("Unpublish")).toBeNull();
    expect(queryButton("Discard changes")).toBeNull();
    type("Title", "New");
    fireEvent.click(button("Publish"));
    await screen.findByRole("button", { name: "Publish changes" });
    expect(server.sent("POST /admin/knowledge/k1/publish")[0]!.body).toMatchObject({ updatedAt: 100, fields: { title: "New" } });
  });
  it("Unpublish khóa khi chưa lưu, gửi phiên bản khi đã lưu", async () => {
    const { server } = await open(published, { "POST /admin/knowledge/k1/unpublish": json(article({ updatedAt: 200 })) });
    type("Title", "New");
    expect(button("Unpublish").disabled).toBe(true);
    expect(screen.getByText("Save before unpublishing.")).toBeTruthy();
    type("Title", "Hello");
    fireEvent.click(button("Unpublish"));
    await screen.findByRole("button", { name: "Publish" });
    expect(server.sent("POST /admin/knowledge/k1/unpublish")[0]!.body).toEqual({ updatedAt: 100 });
  });
  it("Discard hỏi trước rồi thay bằng bản đã publish", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { server } = await open(published, {
      "DELETE /admin/knowledge/k1/draft": json(article({ status: "published", updatedAt: 90 }, { title: "Live" })),
    });
    type("Title", "Local");
    fireEvent.click(button("Discard changes"));
    expect(server.sent("DELETE /admin/knowledge/k1/draft")).toHaveLength(0);
    confirm.mockReturnValue(true);
    fireEvent.click(button("Discard changes"));
    await waitFor(() => expect(box("Title").value).toBe("Live"));
    expect(server.sent("DELETE /admin/knowledge/k1/draft")).toHaveLength(1);
    expect(queryButton("Discard changes")).toBeNull();
  });
  it("Delete hỏi một lần, kể cả khi chưa lưu", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const { server, router } = await open(article(), {
      "DELETE /admin/knowledge/k1": noContent, "GET /admin/knowledge": json(pageOf([])),
    });
    type("Title", "Local");
    fireEvent.click(button("Delete"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/knowledge"));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith('Delete "Hello" permanently?');
    expect(server.sent("DELETE /admin/knowledge/k1")[0]!.body).toEqual({ updatedAt: 100 });
  });
  it("favorite không đổi form và không nhận phiên bản mới", async () => {
    const { server } = await open(article(), {
      "PUT /admin/knowledge/k1/favorite": json(article({ isFavorite: true, updatedAt: 999 }, { title: "Other tab" })),
      "PATCH /admin/knowledge/k1": fail(409, "conflict"),
    });
    type("Title", "Local");
    fireEvent.click(button("Favorite"));
    await waitFor(() => expect(button("Favorite").getAttribute("aria-pressed")).toBe("true"));
    expect(box("Title").value).toBe("Local");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await screen.findByRole("alert");
    expect(version(server.sent("PATCH /admin/knowledge/k1")[0]!)).toBe(100);
  });
  it("đang chạy thì khóa mọi hành động", async () => {
    const slow = deferred();
    await open(published, { "POST /admin/knowledge/k1/publish": slow.handler });
    fireEvent.click(button("Publish changes"));
    await waitFor(() => expect(button("Publish changes").disabled).toBe(true));
    for (const name of ["Save", "Unpublish", "Discard changes", "Delete", "Favorite"]) expect(button(name).disabled).toBe(true);
  });
});

describe("dữ liệu đã đổi ở nơi khác", () => {
  it("xung đột: tải bản mới sau khi xác nhận, Save dùng phiên bản mới", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { server } = await open(article(), { "PATCH /admin/knowledge/k1": fail(409, "conflict") });
    type("Title", "Local");
    fireEvent.click(button("Save"));
    const load = await screen.findByRole("button", { name: "Load latest version" });
    server.routes["GET /admin/knowledge/k1"] = json(article({ updatedAt: 300 }, { title: "Remote" }));
    await waitFor(() => expect((load as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(load);
    expect(box("Title").value).toBe("Local");
    confirm.mockReturnValue(true);
    fireEvent.click(load);
    await waitFor(() => expect(box("Title").value).toBe("Remote"));
    expect(queryButton("Load latest version")).toBeNull();
    type("Title", "Again");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    expect(version(server.sent("PATCH /admin/knowledge/k1")[1]!)).toBe(300);
  });
  it("tag đã bị xóa: bỏ chọn, báo, Save lại được", async () => {
    const tags = [{ id: "a", name: "Alpha", slug: "alpha" }, { id: "b", name: "Beta", slug: "beta" }];
    const { server } = await open(article({}, { tagIds: ["a", "b"] }), {
      "GET /tags": json(tags), "PATCH /admin/knowledge/k1": fail(400, "validation", { tagIds: "Unknown tag" }),
    });
    await screen.findByRole("checkbox", { name: "Beta" });
    server.routes["GET /tags"] = json([tags[0]]);
    type("Title", "New");
    fireEvent.click(button("Save"));
    await screen.findByText("A selected tag no longer exists. It was removed; save again.");
    expect(screen.queryByRole("checkbox", { name: "Beta" })).toBeNull();
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    expect(server.sent("PATCH /admin/knowledge/k1")[1]!.body).toMatchObject({ fields: { tagIds: ["a"], title: "New" } });
  });
  it("Save lại khi danh sách tag còn đang tải: editor vẫn lưu được về sau", async () => {
    const tags = [{ id: "a", name: "Alpha", slug: "alpha" }, { id: "b", name: "Beta", slug: "beta" }];
    const { server } = await open(article({}, { tagIds: ["a", "b"] }), {
      "GET /tags": json(tags), "PATCH /admin/knowledge/k1": fail(400, "validation", { tagIds: "Unknown tag" }),
    });
    await screen.findByRole("checkbox", { name: "Beta" });
    const reload = deferred();
    const second = deferred();
    server.routes["GET /tags"] = reload.handler;
    type("Title", "New");
    fireEvent.click(button("Save"));
    await screen.findByText("Unknown tag");
    server.routes["PATCH /admin/knowledge/k1"] = second.handler;
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    await act(async () => reload.resolve(Response.json([tags[0]])));
    await act(async () => second.resolve(Response.json(article({ updatedAt: 200 }, { title: "New", tagIds: ["a"] }))));
    await screen.findByText("Saved");
    type("Title", "Later");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(3));
    expect(server.sent("PATCH /admin/knowledge/k1")[2]!.body).toMatchObject({ updatedAt: 200 });
  });
  it("category đã bị xóa: bỏ chọn và báo", async () => {
    const category = { id: "c", name: "Cat", slug: "cat", parentId: null, description: "", icon: null, sortOrder: 0 };
    const { server } = await open(article({}, { categoryId: "c" }), {
      "GET /categories": json([category]),
      "PATCH /admin/knowledge/k1": fail(400, "validation", { categoryId: "Unknown category" }),
    });
    server.routes["GET /categories"] = json([]);
    type("Title", "New");
    fireEvent.click(button("Save"));
    await screen.findByText("The selected category no longer exists. It was removed; save again.");
    expect((screen.getByRole("combobox", { name: "Category" }) as HTMLSelectElement).value).toBe("");
  });
});
