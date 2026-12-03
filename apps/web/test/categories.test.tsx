import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fail, json, mockApi, noContent } from "./api";
import { renderAt } from "./render";

const c = (id: string, name: string, parentId: string | null, sortOrder: number) =>
  ({ id, name, slug: id, parentId, description: `${name} docs`, icon: "box", sortOrder });
const all = [c("web", "Web", null, 0), c("react", "React", "web", 0), c("css", "CSS", "web", 1),
  c("hooks", "Hooks", "react", 0), c("ops", "Ops", null, 1)];
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const dialog = () => screen.queryByRole("dialog", { name: /category$/ });
const status = () => screen.getByRole("status").textContent;
const open = async (handlers = {}) => {
  const server = mockApi({ "GET /categories": json(all), ...handlers });
  renderAt("/admin/categories");
  await screen.findByRole("button", { name: "Edit Web" });
  return server;
};

describe("category", () => {
  it("hiện cây, khóa nút ở đầu và cuối, đọc không qua cache", async () => {
    const server = await open();
    const web = button("Edit Web").closest("li")!;
    expect(within(web).getByRole("button", { name: "Edit Hooks" })).toBeTruthy();
    expect(within(web).queryByRole("button", { name: "Edit Ops" })).toBeNull();
    expect(button("Move React up").disabled).toBe(true);
    expect(button("Move CSS down").disabled).toBe(true);
    expect(server.sent("GET /categories")[0]!.init?.cache).toBe("reload");
  });
  it("tạo mới gửi đủ field, đóng popup, toast, focus về New category", async () => {
    const server = await open({ "POST /admin/categories": json(all[0], 201) });
    fireEvent.click(button("New category"));
    fireEvent.change(box("Name"), { target: { value: "Go" } });
    fireEvent.click(button("Create category"));
    await waitFor(() => expect(server.sent("GET /categories")).toHaveLength(2));
    expect(server.sent("POST /admin/categories")[0]!.body)
      .toEqual({ name: "Go", slug: "", parentId: null, description: "", icon: null });
    await waitFor(() => expect(dialog()).toBeNull());
    expect(status()).toBe("Category created");
    expect(document.activeElement).toBe(button("New category"));
  });
  it("sửa giữ mọi field, không cho chọn chính nó hay con cháu làm cha", async () => {
    const server = await open({ "PATCH /admin/categories/react": json(all[1]) });
    fireEvent.click(button("Edit React"));
    const parent = within(screen.getByRole("dialog", { name: "Edit category" })).getByRole("combobox", { name: "Parent" }) as HTMLSelectElement;
    expect([...parent.options].map((o) => o.value)).toEqual(["", "web", "css", "ops"]);
    fireEvent.change(box("Name"), { target: { value: "React 19" } });
    fireEvent.click(button("Save category"));
    await waitFor(() => expect(server.sent("PATCH /admin/categories/react")).toHaveLength(1));
    expect(server.sent("PATCH /admin/categories/react")[0]!.body)
      .toEqual({ name: "React 19", slug: "react", parentId: "web", description: "React docs", icon: "box" });
    await waitFor(() => expect(status()).toBe("Category saved"));
  });
  it("đổi thứ tự gửi ID anh em", async () => {
    const server = await open({ "PUT /admin/categories/reorder": noContent });
    fireEvent.click(button("Move React down"));
    await waitFor(() => expect(server.sent("PUT /admin/categories/reorder")).toHaveLength(1));
    expect(server.sent("PUT /admin/categories/reorder")[0]!.body).toEqual({ ids: ["css", "react"] });
  });
  it("xóa hỏi trước; đang dùng thì báo lỗi, mục còn nguyên", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const server = await open({ "DELETE /admin/categories/ops": fail(409, "category_in_use") });
    fireEvent.click(button("Delete Ops"));
    expect(server.sent("DELETE /admin/categories/ops")).toHaveLength(0);
    confirm.mockReturnValue(true);
    fireEvent.click(button("Delete Ops"));
    expect((await screen.findByRole("alert")).textContent).toContain("server: category_in_use");
    expect(button("Edit Ops")).toBeTruthy();
    expect(server.sent("DELETE /admin/categories/ops")).toHaveLength(1);
    expect(status()).toBe("");
  });
  it("xóa thành công: toast, focus về New category", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await open({ "DELETE /admin/categories/ops": noContent });
    fireEvent.click(button("Delete Ops"));
    await waitFor(() => expect(status()).toBe("Category deleted"));
    expect(document.activeElement).toBe(button("New category"));
  });
  it("lỗi lưu giữ form và hiện lỗi theo ô", async () => {
    await open({ "POST /admin/categories": fail(409, "slug_taken", { slug: "Slug is already in use" }) });
    fireEvent.click(button("New category"));
    fireEvent.change(box("Name"), { target: { value: "Web" } });
    fireEvent.click(button("Create category"));
    await within(dialog()!).findByText("Slug is already in use");
    expect(box("Name").value).toBe("Web");
    expect(box("Slug").getAttribute("aria-invalid")).toBe("true");
  });
});
