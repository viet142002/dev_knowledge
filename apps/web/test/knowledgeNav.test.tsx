import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fail, json, mockApi, offline, pageOf, published } from "./api";
import { renderAt } from "./render";

const c = (id: string, name: string, parentId: string | null, icon: string | null = null) =>
  ({ id, name, slug: id, parentId, description: "", icon, sortOrder: 0 });
const handlers = {
  "GET /categories": json([c("web", "Web", null, "globe"), c("react", "React", "web", "constructor")]),
  "GET /tags": json([{ id: "a", name: "Alpha", slug: "alpha" }]),
  "GET /knowledge": json(pageOf([])),
  "GET /knowledge/getting-started": fail(404, "not_found"),
};
const sub = () => within(screen.getByRole("navigation", { name: "Knowledge" }));

describe("điều hướng kiến thức", () => {
  it("hiện cây category, tag, đánh dấu mục đang chọn, vẽ icon biết tên", async () => {
    mockApi(handlers);
    renderAt("/knowledge?category=react");
    const react = await waitFor(() => sub().getByRole("link", { name: "React" }));
    await waitFor(() => sub().getByRole("link", { name: "Alpha" }));
    expect(sub().getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/knowledge", "/knowledge?category=web", "/knowledge?category=react", "/knowledge?tag=alpha",
    ]);
    expect(react.getAttribute("aria-current")).toBe("page");
    expect(sub().getByRole("link", { name: "All Knowledge" }).getAttribute("aria-current")).toBeNull();
    expect(sub().getByRole("link", { name: "Web" }).querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(react.querySelector("svg")).toBeNull();
  });
  it("Getting Started hiện khi bài đã publish", async () => {
    mockApi({ ...handlers, "GET /knowledge/getting-started": json(published({ slug: "getting-started" })) });
    renderAt("/favorites");
    const link = await waitFor(() => sub().getByRole("link", { name: "Getting Started" }));
    expect(link.getAttribute("href")).toBe("/knowledge/getting-started");
  });
  it.each(["/settings", "/tools"])("%s không có điều hướng con, không tải category", async (path) => {
    const server = mockApi(handlers);
    renderAt(path);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("navigation", { name: "Knowledge" })).toBeNull();
    expect(server.sent("GET /categories")).toHaveLength(0);
  });
  it("category lỗi: trang vẫn dùng được, thử lại được", async () => {
    const server = mockApi({ ...handlers, "GET /categories": offline });
    renderAt("/knowledge");
    const retry = await waitFor(() => sub().getByRole("button", { name: "Try again" }));
    expect(sub().getByRole("link", { name: "All Knowledge" })).toBeTruthy();
    server.routes["GET /categories"] = handlers["GET /categories"];
    fireEvent.click(retry);
    expect(await waitFor(() => sub().getByRole("link", { name: "Web" }))).toBeTruthy();
  });
  it("trong drawer: bấm category thì đóng", async () => {
    mockApi(handlers);
    renderAt("/knowledge");
    fireEvent.click(await screen.findByRole("button", { name: "Open navigation" }));
    const drawer = within(screen.getByRole("dialog", { name: "Navigation" }));
    fireEvent.click(await drawer.findByRole("link", { name: "Web" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull());
  });
  it("form category gợi ý tên icon", async () => {
    mockApi(handlers);
    renderAt("/admin/categories");
    fireEvent.click(await screen.findByRole("button", { name: "New category" }));
    const icon = screen.getByRole("combobox", { name: "Icon" });
    const options = document.getElementById(icon.getAttribute("list")!)!.querySelectorAll("option");
    expect([...options].map((o) => o.value)).toContain("book-open");
  });
});
