import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { categoryChain } from "../src/modules/knowledge/taxonomy";
import { deferred, fail, json, mockApi, offline, published } from "./api";
import { renderAt } from "./render";

const c = (id: string, name: string, parentId: string | null) =>
  ({ id, name, slug: id, parentId, description: "", icon: null, sortOrder: 0 });
const categories = [c("web", "Web", null), c("react", "React", "web")];
const shell = { "GET /categories": json(categories), "GET /tags": json([]), "GET /knowledge/getting-started": fail(404, "not_found") };
const crumbs = () => within(screen.getByRole("navigation", { name: "Breadcrumb" }));
const main = () => within(screen.getByRole("main"));
const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });

describe("trang đọc", () => {
  it("hiện nội dung dạng text, metadata, tag và nguồn", async () => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({
      contentMarkdown: "# Heading\n<script>alert(1)</script>", sourceUrl: "https://example.com/a",
      tags: [{ id: "a", name: "Alpha", slug: "alpha" }],
    })) });
    renderAt("/knowledge/hello");
    await h1("Hello");
    // The renderer loads lazily.
    expect(await main().findByRole("heading", { level: 1, name: /^Heading/ })).toBeTruthy();
    expect(main().getByText(/<script>alert\(1\)<\/script>/)).toBeTruthy();
    expect(screen.getByRole("main").querySelector("script")).toBeNull();
    const source = main().getByRole("link", { name: "Source" });
    expect(["href", "target", "rel"].map((a) => source.getAttribute(a)))
      .toEqual(["https://example.com/a", "_blank", "noopener noreferrer"]);
    expect(main().getByRole("link", { name: "Alpha" }).getAttribute("href")).toBe("/knowledge?tag=alpha");
    expect(main().getByText(/^Published /)).toBeTruthy();
  });
  it("breadcrumb theo chuỗi category, title lấy seoTitle", async () => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ categoryId: "react", seoTitle: "Hello SEO" })) });
    renderAt("/knowledge/hello");
    await waitFor(() => expect(crumbs().getByRole("link", { name: "React" })).toBeTruthy());
    expect(crumbs().getAllByRole("link").map((a) => a.getAttribute("href")))
      .toEqual(["/", "/knowledge", "/knowledge?category=web", "/knowledge?category=react"]);
    expect(crumbs().getByText("Hello").getAttribute("aria-current")).toBe("page");
    await waitFor(() => expect(document.title).toBe("Hello SEO · DevSpace"));
  });
  it("category tải lỗi vẫn đọc được bài", async () => {
    mockApi({ ...shell, "GET /categories": offline, "GET /knowledge/hello": json(published({ categoryId: "react" })) });
    renderAt("/knowledge/hello");
    await h1("Hello");
    await waitFor(() => expect(crumbs().getByText("Hello")).toBeTruthy());
    expect(crumbs().getAllByRole("link").map((a) => a.textContent)).toEqual(["Home", "Knowledge"]);
  });
  it("bài không tồn tại", async () => {
    mockApi({ ...shell, "GET /knowledge/gone": fail(404, "not_found") });
    renderAt("/knowledge/gone");
    await h1("Article not found");
    await waitFor(() => expect(document.title).toBe("Article not found · DevSpace"));
    expect(main().getByRole("link", { name: "Back to knowledge" }).getAttribute("href")).toBe("/knowledge");
  });
  it("slug lạ được mã hóa trong đường dẫn API", async () => {
    const server = mockApi({ ...shell, "GET /knowledge/a%3Fb": fail(404, "not_found") });
    renderAt("/knowledge/a%3Fb");
    await h1("Article not found");
    expect(server.sent("GET /knowledge/a%3Fb")).toHaveLength(1);
  });
  it("lỗi khác: thử lại được", async () => {
    const server = mockApi({ ...shell, "GET /knowledge/hello": fail(500, "internal") });
    renderAt("/knowledge/hello");
    const retry = await main().findByRole("button", { name: "Try again" });
    server.routes["GET /knowledge/hello"] = json(published());
    fireEvent.click(retry);
    expect(await h1("Hello")).toBeTruthy();
  });
  it("chuyển bài hay rời trang không giữ title và breadcrumb cũ", async () => {
    const slow = deferred();
    mockApi({ ...shell, "GET /knowledge/hello": json(published()), "GET /knowledge/next": slow.handler });
    const router = renderAt("/knowledge/hello");
    await waitFor(() => expect(document.title).toBe("Hello · DevSpace"));
    await act(() => router.navigate("/knowledge/next"));
    expect(screen.queryByText("Hello")).toBeNull();
    expect(document.title).toBe("Knowledge · DevSpace");
    await act(async () => slow.resolve(Response.json(published({ slug: "next", title: "Next" }))));
    await waitFor(() => expect(document.title).toBe("Next · DevSpace"));
    await act(() => router.navigate("/settings"));
    expect(document.title).toBe("Settings · DevSpace");
    expect(crumbs().queryByText("Next")).toBeNull();
  });
  it("bài đã tải rồi bị gỡ: lần tải lại sau hiện không tìm thấy", async () => {
    const server = mockApi({ ...shell, "GET /knowledge/hello": json(published()) });
    const router = renderAt("/knowledge/hello");
    await h1("Hello");
    await act(() => router.navigate("/settings"));
    server.routes["GET /knowledge/hello"] = fail(404, "not_found");
    const later = Date.now() + 120_000;
    vi.spyOn(Date, "now").mockReturnValue(later);
    await act(() => router.navigate("/knowledge/hello"));
    expect(await h1("Article not found")).toBeTruthy();
    expect(screen.queryByText("Body")).toBeNull();
  });
  it("quay lại bài đã tải vẫn đặt đúng title", async () => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published()) });
    const router = renderAt("/knowledge/hello");
    await waitFor(() => expect(document.title).toBe("Hello · DevSpace"));
    await act(() => router.navigate("/settings"));
    await act(() => router.navigate("/knowledge/hello"));
    expect(document.title).toBe("Hello · DevSpace");
  });
});

describe("categoryChain", () => {
  const names = (list: ReturnType<typeof c>[], id: string | null) => categoryChain(list, id).map((x) => x.name);
  it("gốc đứng đầu", () => expect(names(categories, "react")).toEqual(["Web", "React"]));
  it("không có category", () => expect(names(categories, null)).toEqual([]));
  it("cha không tồn tại", () => expect(names([c("a", "A", "zz")], "a")).toEqual(["A"]));
  it("vòng", () => expect(names([c("a", "A", "b"), c("b", "B", "a")], "a")).toEqual(["B", "A"]));
});
