import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { deferred, fail, json, mockApi, noContent } from "./api";
import { renderAt } from "./render";

const tag = { id: "a", name: "Alpha", slug: "alpha" };
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const dialog = () => screen.queryByRole("dialog", { name: /tag$/ });
const status = () => screen.getByRole("status").textContent;
const closed = () => waitFor(() => expect(dialog()).toBeNull());
const open = async (handlers = {}) => {
  const server = mockApi({ "GET /tags": json([tag]), ...handlers });
  const router = renderAt("/admin/tags");
  await screen.findByRole("button", { name: "Edit Alpha" });
  return { server, router };
};
const create = (name: string) => {
  fireEvent.click(button("New tag"));
  fireEvent.change(box("Name"), { target: { value: name } });
  fireEvent.click(button("Create tag"));
};

describe("tag", () => {
  it("chỉ có danh sách; New tag mở popup, focus vào Name", async () => {
    await open();
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
    fireEvent.click(button("New tag"));
    expect(screen.getByRole("dialog", { name: "New tag" })).toBeTruthy();
    expect(document.activeElement).toBe(box("Name"));
  });
  it("tạo: đóng popup, toast, tải lại, focus về New tag", async () => {
    const { server } = await open({ "POST /admin/tags": json(tag, 201) });
    expect(server.sent("GET /tags")[0]!.init?.cache).toBe("reload");
    create("Beta");
    await closed();
    expect(status()).toBe("Tag created");
    expect(server.sent("POST /admin/tags")[0]!.body).toEqual({ name: "Beta", slug: "" });
    expect(server.sent("GET /tags")).toHaveLength(2);
    expect(document.activeElement).toBe(button("New tag"));
  });
  it("đang lưu: spinner, aria-busy, tên nút giữ nguyên", async () => {
    const slow = deferred();
    await open({ "POST /admin/tags": slow.handler });
    create("Beta");
    await waitFor(() => expect(button("Create tag").getAttribute("aria-busy")).toBe("true"));
    expect(button("Create tag").disabled).toBe(true);
    expect(button("Create tag").querySelector("svg")).not.toBeNull();
    await act(async () => slow.resolve(Response.json(tag, { status: 201 })));
    await closed();
  });
  it("sửa đổi tên giữ slug, toast Tag saved, focus về Edit Alpha", async () => {
    const { server } = await open({ "PATCH /admin/tags/a": json(tag) });
    fireEvent.click(button("Edit Alpha"));
    expect(box("Name").value).toBe("Alpha");
    fireEvent.change(box("Name"), { target: { value: "A1" } });
    fireEvent.click(button("Save tag"));
    await closed();
    expect(server.sent("PATCH /admin/tags/a")[0]!.body).toEqual({ name: "A1", slug: "alpha" });
    expect(status()).toBe("Tag saved");
    expect(document.activeElement).toBe(button("Edit Alpha"));
  });
  it("xóa hỏi trước; xong thì toast và focus về New tag", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { server } = await open({ "DELETE /admin/tags/a": noContent });
    fireEvent.click(button("Delete Alpha"));
    expect(server.sent("DELETE /admin/tags/a")).toHaveLength(0);
    confirm.mockReturnValue(true);
    server.routes["GET /tags"] = json([]);
    fireEvent.click(button("Delete Alpha"));
    await waitFor(() => expect(status()).toBe("Tag deleted"));
    expect(confirm).toHaveBeenLastCalledWith('Delete tag "Alpha"? It will be removed from every article.');
    expect(document.activeElement).toBe(button("New tag"));
  });
  it("lỗi theo ô: popup không đóng, giữ chữ", async () => {
    await open({ "POST /admin/tags": fail(409, "slug_taken", { slug: "Slug is already in use" }) });
    create("Alpha");
    expect(await within(dialog()!).findByText("Slug is already in use")).toBeTruthy();
    expect(box("Name").value).toBe("Alpha");
    await waitFor(() => expect(button("Create tag").getAttribute("aria-busy")).toBe("false"));
  });
  it("lỗi không theo ô hiện trong popup", async () => {
    await open({ "POST /admin/tags": fail(500, "internal") });
    create("Beta");
    expect(await within(dialog()!).findByRole("alert")).toBeTruthy();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
  it("Esc và Cancel đóng, focus về nút mở", async () => {
    await open();
    fireEvent.click(button("Edit Alpha"));
    act(() => void dialog()!.dispatchEvent(new Event("close")));
    await closed();
    expect(document.activeElement).toBe(button("Edit Alpha"));
    fireEvent.click(button("New tag"));
    fireEvent.click(button("Cancel"));
    await closed();
  });
  it("mục đang sửa bị xóa nơi khác: đóng popup thì focus về New tag", async () => {
    const { server } = await open({ "PATCH /admin/tags/a": fail(404, "not_found") });
    fireEvent.click(button("Edit Alpha"));
    server.routes["GET /tags"] = json([]);
    fireEvent.click(button("Save tag"));
    await within(dialog()!).findByRole("alert");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Edit Alpha" })).toBeNull());
    act(() => void dialog()!.dispatchEvent(new Event("close")));
    await closed();
    expect(document.activeElement).toBe(button("New tag"));
  });
  it("tạo xong rời trang, toast vẫn còn", async () => {
    const { router } = await open({ "POST /admin/tags": json(tag, 201), "GET /auth/me": json({ authenticated: true }) });
    create("Beta");
    await closed();
    await act(() => router.navigate("/settings"));
    await screen.findByRole("heading", { level: 1, name: "Settings" });
    expect(screen.getByText("Tag created")).toBeTruthy();
  });
});
