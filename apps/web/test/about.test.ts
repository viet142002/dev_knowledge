import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { json, mockApi, offline, pageOf, summary } from "./api";

const pub = resolve(__dirname, "../public");
const html = readFileSync(resolve(pub, "about/index.html"), "utf8");
const page = new DOMParser().parseFromString(html, "text/html");
const links = (name: string) => [...page.querySelectorAll("a")].filter((a) => a.textContent!.trim() === name);

describe("trang /about tĩnh", () => {
  it("giữ h1, title, lối vào thư viện và skip link; không quảng cáo tool", () => {
    expect([...page.querySelectorAll("h1")].map((h) => h.textContent)).toEqual(["A developer's knowledge, easy to find again"]);
    expect(page.title).toBe("About · DevSpace");
    expect(links("Browse knowledge").length).toBeGreaterThan(0);
    expect(links("Browse knowledge").every((a) => a.getAttribute("href") === "/knowledge")).toBe(true);
    const skip = links("Skip to content")[0]!.getAttribute("href")!;
    expect(page.querySelector(skip)?.tagName).toBe("MAIN");
    expect(page.querySelector('[aria-label="Main"]')).toBeNull();
    expect(page.body.textContent).not.toMatch(/developer tools/i);
  });
  it("mọi file được gọi đều có thật, không inline script, theme tải trước", () => {
    const refs = [...page.querySelectorAll("link[href], script[src], img[src], meta[property='og:image']")]
      .map((el) => el.getAttribute("href") ?? el.getAttribute("src") ?? el.getAttribute("content")!);
    expect(refs.filter((ref) => !existsSync(resolve(pub, `.${ref}`)))).toEqual([]);
    const scripts = [...page.querySelectorAll("script")];
    expect(scripts.every((s) => s.hasAttribute("src") && !s.textContent!.trim())).toBe(true);
    expect(scripts[0]!.getAttribute("src")).toBe("/theme.js");
  });
});

describe("about.js", () => {
  const run = () => {
    document.body.innerHTML = '<button data-theme-button></button><div data-recent hidden><ul></ul></div>';
    new Function(readFileSync(resolve(pub, "about/about.js"), "utf8"))();
  };
  const box = () => document.querySelector<HTMLElement>("[data-recent]")!;
  const button = () => document.querySelector("button")!;
  afterEach(() => void (document.body.innerHTML = ""));

  it("nút theme hiện lựa chọn và xoay vòng", () => {
    mockApi({ "GET /knowledge": json(pageOf([])) });
    run();
    expect(button().getAttribute("aria-label")).toBe("Theme: System");
    fireEvent.click(button());
    expect(button().getAttribute("aria-label")).toBe("Theme: Light");
    fireEvent.click(button());
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(button().textContent).toBe("Dark");
  });
  it("hiện bài mới, slug được mã hóa, tiêu đề là chữ thường", async () => {
    const server = mockApi({ "GET /knowledge": json(pageOf([summary({ slug: "a b?c", title: "<img src=x>" })])) });
    run();
    await waitFor(() => expect(box().hidden).toBe(false));
    const link = box().querySelector("a")!;
    expect([link.getAttribute("href"), link.textContent]).toEqual(["/knowledge/a%20b%3Fc", "<img src=x>"]);
    expect(box().querySelector("img")).toBeNull();
    expect(server.sent("GET /knowledge")[0]!.url.searchParams.get("pageSize")).toBe("5");
  });
  it.each([["rỗng", json(pageOf([]))], ["lỗi 500", json({}, 500)], ["offline", offline]])("%s thì ẩn khối", async (_, reply) => {
    const server = mockApi({ "GET /knowledge": reply });
    run();
    await waitFor(() => expect(server.sent("GET /knowledge")).toHaveLength(1));
    await new Promise((done) => setTimeout(done, 0));
    expect(box().hidden).toBe(true);
    vi.restoreAllMocks();
  });
});
