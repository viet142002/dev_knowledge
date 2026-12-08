import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fail, json, mockApi, published } from "./api";
import { renderAt } from "./render";

const shell = { "GET /categories": json([]), "GET /tags": json([]), "GET /knowledge/getting-started": fail(404, "not_found") };
const body = "## Cài đặt\ntext\n### Chi tiết\ntext\n## Dùng\ntext";
const toc = () => within(screen.getByRole("navigation", { name: "On this page" }));

describe("mục lục", () => {
  it("liệt kê heading, bấm thì đổi hash", async () => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ contentMarkdown: body })) });
    const router = renderAt("/knowledge/hello");
    await waitFor(() => expect(toc().getAllByRole("link")).toHaveLength(3));
    expect(toc().getAllByRole("link").map((a) => a.getAttribute("href")))
      .toEqual(["/knowledge/hello#h-cai-dat", "/knowledge/hello#h-chi-tiet", "/knowledge/hello#h-dung"]);
    await act(async () => { fireEvent.click(toc().getByRole("link", { name: "Dùng" })); });
    expect(router.state.location.hash).toBe("#h-dung");
  });
  it("đánh dấu section đang đọc theo vị trí cuộn", async () => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ contentMarkdown: body })) });
    renderAt("/knowledge/hello");
    await waitFor(() => expect(toc().getAllByRole("link")).toHaveLength(3));
    const current = () => toc().getAllByRole("link").filter((a) => a.getAttribute("aria-current")).map((a) => a.textContent);
    const place = (tops: Record<string, number>) => {
      for (const [id, top] of Object.entries(tops)) document.getElementById(id)!.getBoundingClientRect = () => ({ top }) as DOMRect;
      act(() => void fireEvent.scroll(window));
    };
    place({ "h-cai-dat": 300, "h-chi-tiet": 600, "h-dung": 900 });
    expect(current()).toEqual(["Cài đặt"]);
    place({ "h-cai-dat": -400, "h-chi-tiet": 72, "h-dung": 500 });
    expect(current()).toEqual(["Chi tiết"]);
  });
  it("dưới 2 heading thì không có", async () => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ contentMarkdown: "## One" })) });
    renderAt("/knowledge/hello");
    await screen.findByRole("heading", { level: 2, name: /One/ });
    expect(screen.queryByRole("navigation", { name: "On this page" })).toBeNull();
  });
  it("mở URL có hash: cuộn tới sau khi nội dung hiện", async () => {
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ contentMarkdown: body })) });
    renderAt("/knowledge/hello#h-dung");
    await waitFor(() => expect(scroll.mock.contexts.map((e) => (e as Element).id)).toContain("h-dung"));
  });
  it.each(["#%E0%A4%A", "#nope"])("hash %s không gây lỗi", async (hash) => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ contentMarkdown: body })) });
    renderAt(`/knowledge/hello${hash}`);
    expect(await screen.findByRole("navigation", { name: "On this page" })).toBeTruthy();
  });
  it("chuyển sang bài không có heading thì mục lục cũ mất", async () => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ contentMarkdown: body })),
      "GET /knowledge/next": json(published({ slug: "next", title: "Next", contentMarkdown: "plain" })) });
    const router = renderAt("/knowledge/hello");
    await screen.findByRole("navigation", { name: "On this page" });
    await act(() => router.navigate("/knowledge/next"));
    await screen.findByText("plain");
    expect(screen.queryByRole("navigation", { name: "On this page" })).toBeNull();
  });
});
