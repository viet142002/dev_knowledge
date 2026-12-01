import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fail, json, mockApi, noContent } from "./api";
import { renderAt } from "./render";

const tag = { id: "a", name: "Alpha", slug: "alpha" };
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const open = async (handlers = {}) => {
  const server = mockApi({ "GET /tags": json([tag]), ...handlers });
  renderAt("/admin/tags");
  await screen.findByRole("button", { name: "Edit Alpha" });
  return server;
};

describe("tag", () => {
  it("tạo mới, đọc không qua cache, tải lại", async () => {
    const server = await open({ "POST /admin/tags": json(tag, 201) });
    expect(server.sent("GET /tags")[0]!.init?.cache).toBe("reload");
    fireEvent.change(box("Name"), { target: { value: "Beta" } });
    fireEvent.click(button("Create tag"));
    await waitFor(() => expect(server.sent("GET /tags")).toHaveLength(2));
    expect(server.sent("POST /admin/tags")[0]!.body).toEqual({ name: "Beta", slug: "" });
    await waitFor(() => expect(box("Name").value).toBe(""));
  });
  it("đổi tên giữ slug", async () => {
    const server = await open({ "PATCH /admin/tags/a": json(tag) });
    fireEvent.click(button("Edit Alpha"));
    fireEvent.change(box("Name"), { target: { value: "A1" } });
    fireEvent.click(button("Save tag"));
    await waitFor(() => expect(server.sent("PATCH /admin/tags/a")).toHaveLength(1));
    expect(server.sent("PATCH /admin/tags/a")[0]!.body).toEqual({ name: "A1", slug: "alpha" });
  });
  it("xóa hỏi trước", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const server = await open({ "DELETE /admin/tags/a": noContent });
    fireEvent.click(button("Delete Alpha"));
    expect(server.sent("DELETE /admin/tags/a")).toHaveLength(0);
    confirm.mockReturnValue(true);
    fireEvent.click(button("Delete Alpha"));
    await waitFor(() => expect(server.sent("GET /tags")).toHaveLength(2));
    expect(server.sent("DELETE /admin/tags/a")).toHaveLength(1);
    expect(confirm).toHaveBeenLastCalledWith('Delete tag "Alpha"? It will be removed from every article.');
  });
  it("lỗi giữ form", async () => {
    await open({ "POST /admin/tags": fail(409, "slug_taken", { slug: "Slug is already in use" }) });
    fireEvent.change(box("Name"), { target: { value: "Alpha" } });
    fireEvent.click(button("Create tag"));
    await screen.findByText("Slug is already in use");
    expect(box("Name").value).toBe("Alpha");
  });
});
