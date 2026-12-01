import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json, mockApi, offline, pageOf } from "./api";
import { renderAt } from "./render";

const summary = { id: "k1", title: "Hello", slug: "hello", type: "note", status: "draft",
  hasDraft: false, isFavorite: false, updatedAt: 100, publishedAt: null };
const list = ({ url }: { url: URL }) => Response.json(
  url.searchParams.get("status") === "published" ? pageOf([], 7)
    : url.searchParams.get("status") === "draft" ? pageOf([], 3) : pageOf([summary]));

describe("cổng admin", () => {
  it("chưa đăng nhập: chỉ có link đăng nhập", async () => {
    const server = mockApi({ "GET /auth/me": json({ authenticated: false }) });
    renderAt("/admin");
    expect(await screen.findByRole("link", { name: "Sign in with GitHub" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Admin" })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Admin" })).toBeNull();
    expect(server.sent("GET /admin/knowledge")).toHaveLength(0);
  });
  it("dashboard hiện số bài, bài mới sửa và điều hướng admin", async () => {
    mockApi({ "GET /admin/knowledge": list });
    renderAt("/admin");
    expect(await screen.findByText("Published: 7")).toBeTruthy();
    expect(await screen.findByText("Drafts: 3")).toBeTruthy();
    expect((await screen.findByRole("link", { name: "Hello" })).getAttribute("href")).toBe("/admin/knowledge/k1");
    expect(screen.getByRole("link", { name: "New article" }).getAttribute("href")).toBe("/admin/knowledge/new");
    expect(within(screen.getByRole("navigation", { name: "Admin" })).getAllByRole("link").map((a) => a.getAttribute("href")))
      .toEqual(["/admin", "/admin/knowledge", "/admin/categories", "/admin/tags"]);
  });
  it("list lỗi: thử lại được, vẫn đăng xuất được", async () => {
    const server = mockApi({ "GET /admin/knowledge": offline });
    renderAt("/admin");
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
    server.routes["GET /admin/knowledge"] = list;
    fireEvent.click(retry);
    expect(await screen.findByText("Published: 7")).toBeTruthy();
  });
});
