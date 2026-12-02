import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fail, json, mockApi, offline, pageOf } from "./api";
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

describe("dựng lại index tìm kiếm", () => {
  const steps = [{ indexed: 10, cursor: "a" }, { indexed: 4, cursor: null }];
  it("gọi lặp tới khi hết cursor", async () => {
    let n = 0;
    const server = mockApi({ "GET /admin/knowledge": list, "POST /admin/search/reindex": () => Response.json(steps[n++]) });
    renderAt("/admin");
    fireEvent.click(await screen.findByRole("button", { name: "Rebuild search index" }));
    expect(await screen.findByText("Search index rebuilt: 14 articles")).toBeTruthy();
    expect(server.sent("POST /admin/search/reindex").map((call) => call.body)).toEqual([{ cursor: null }, { cursor: "a" }]);
  });
  it("khóa nút khi đang chạy", async () => {
    let release!: (response: Response) => void;
    mockApi({
      "GET /admin/knowledge": list,
      "POST /admin/search/reindex": () => new Promise<Response>((done) => { release = done; }),
    });
    renderAt("/admin");
    fireEvent.click(await screen.findByRole("button", { name: "Rebuild search index" }));
    const busy = await screen.findByRole("button", { name: "Rebuilding…" });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    release(Response.json({ indexed: 0, cursor: null }));
    expect(await screen.findByText("Search index rebuilt: 0 articles")).toBeTruthy();
  });
  it("lỗi giữa chừng: báo lỗi, thử lại bắt đầu từ đầu", async () => {
    let n = 0;
    const server = mockApi({
      "GET /admin/knowledge": list,
      "POST /admin/search/reindex": () => (n++ === 1 ? fail(500, "internal")({ url: new URL("http://x"), body: null })
        : Response.json(n === 1 ? steps[0] : { indexed: 3, cursor: null })),
    });
    renderAt("/admin");
    fireEvent.click(await screen.findByRole("button", { name: "Rebuild search index" }));
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Search index rebuilt: 3 articles")).toBeTruthy();
    expect(server.sent("POST /admin/search/reindex").map((call) => call.body)).toEqual([
      { cursor: null }, { cursor: "a" }, { cursor: null },
    ]);
  });
});
