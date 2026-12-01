import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json, mockApi, offline, pageOf } from "./api";
import { renderAt } from "./render";

const row = { id: "k1", title: "Hello", slug: "hello", type: "note", status: "published",
  hasDraft: true, isFavorite: false, updatedAt: 100, publishedAt: 50 };
const query = (server: ReturnType<typeof mockApi>) =>
  Object.fromEntries(server.sent("GET /admin/knowledge").at(-1)!.url.searchParams);

describe("danh sách bài", () => {
  it("chưa đăng nhập: không gọi API admin", async () => {
    const server = mockApi({ "GET /auth/me": json({ authenticated: false }) });
    renderAt("/admin/knowledge");
    expect(await screen.findByRole("link", { name: "Sign in with GitHub" })).toBeTruthy();
    expect(server.sent("GET /admin/knowledge")).toHaveLength(0);
  });
  it("hiện trạng thái và link sửa", async () => {
    mockApi({ "GET /admin/knowledge": json(pageOf([row])) });
    renderAt("/admin/knowledge");
    expect((await screen.findByRole("link", { name: "Hello" })).getAttribute("href")).toBe("/admin/knowledge/k1");
    expect(screen.getByText("Unpublished changes")).toBeTruthy();
    expect(screen.getByText("Page 1 of 1")).toBeTruthy();
  });
  it("lấy filter từ URL, search đưa về trang 1", async () => {
    const server = mockApi({ "GET /admin/knowledge": json(pageOf([row], 45, 2)) });
    const router = renderAt("/admin/knowledge?status=draft&q=ab&page=2");
    await screen.findByText("Page 2 of 3");
    expect(query(server)).toEqual({ status: "draft", q: "ab", page: "2" });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search titles" }), { target: { value: "đệ" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(query(server)).toEqual({ status: "draft", q: "đệ", page: "1" }));
    expect(new URLSearchParams(router.state.location.search).get("q")).toBe("đệ");
  });
  it.each(["?status=zzz&page=abc", "?page=-1", "?page=1.5"])("bỏ giá trị lạ %s", async (search) => {
    const server = mockApi({ "GET /admin/knowledge": json(pageOf([])) });
    renderAt(`/admin/knowledge${search}`);
    await screen.findByText("No articles found.");
    expect(query(server)).toEqual({ page: "1" });
  });
  it("Next sang trang sau, Previous khóa ở trang 1", async () => {
    const server = mockApi({ "GET /admin/knowledge": json(pageOf([row], 21)) });
    renderAt("/admin/knowledge");
    await screen.findByText("Page 1 of 2");
    expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(query(server).page).toBe("2"));
  });
  it("đổi favorite rồi tải lại", async () => {
    const server = mockApi({
      "GET /admin/knowledge": json(pageOf([row])), "PUT /admin/knowledge/k1/favorite": json({ isFavorite: true }),
    });
    renderAt("/admin/knowledge");
    fireEvent.click(await screen.findByRole("button", { name: "Favorite Hello" }));
    await waitFor(() => expect(server.sent("GET /admin/knowledge")).toHaveLength(2));
    expect(server.sent("PUT /admin/knowledge/k1/favorite")[0]!.body).toEqual({ isFavorite: true });
  });
  it("lỗi tải: thử lại được", async () => {
    const server = mockApi({ "GET /admin/knowledge": offline });
    renderAt("/admin/knowledge");
    const retry = await screen.findByRole("button", { name: "Try again" });
    server.routes["GET /admin/knowledge"] = json(pageOf([row]));
    fireEvent.click(retry);
    expect(await screen.findByRole("link", { name: "Hello" })).toBeTruthy();
  });
});
