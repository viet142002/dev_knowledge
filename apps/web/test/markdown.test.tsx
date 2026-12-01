import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import Markdown from "../src/modules/markdown/Markdown";
import { safeUrl } from "../src/modules/markdown/urls";

const show = (content: string, onHeadings?: Parameters<typeof Markdown>[0]["onHeadings"]) =>
  render(<MemoryRouter><Markdown content={content} onHeadings={onHeadings} /></MemoryRouter>).container;

describe("an toàn", () => {
  it("raw HTML không thành phần tử", () => {
    const root = show('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n<iframe src="https://a.test"></iframe>\n\na <b onclick="x">b</b>');
    expect(root.querySelectorAll("script, img, iframe, b, [onerror], [onclick]")).toHaveLength(0);
    expect(root.textContent).toContain("<script>alert(1)</script>");
  });
  it.each([
    "javascript:alert(1)", "JaVaScRiPt:alert(1)", "java&#x09;script:alert(1)", "&#106;avascript:alert(1)",
    "vbscript:x", "data:text/html,<script>alert(1)</script>", "file:///etc/passwd",
  ])("link %s không có href nguy hiểm", (url) => {
    const root = show(`[x](<${url}>) <${url}>`);
    for (const a of root.querySelectorAll("a")) expect(new URL(a.href).protocol).toMatch(/^(https?|mailto):$/);
  });
  it.each([
    ["href", "javascript:alert(1)", ""], ["href", " JAVASCRIPT:alert(1)", ""], ["href", "java\tscript:alert(1)", ""],
    ["href", "https://a.test/x", "https://a.test/x"], ["href", "mailto:a@b.test", "mailto:a@b.test"],
    ["href", "/knowledge/x", "/knowledge/x"], ["href", "#h-a", "#h-a"], ["href", "http://[bad", ""],
    ["src", "http://a.test/i.png", ""], ["src", "data:image/png;base64,AA", ""],
    ["src", "https://a.test/i.png", "https://a.test/i.png"], ["src", "/i.png", "/i.png"],
  ] as const)("safeUrl %s %j", (kind, input, output) => expect(safeUrl(input, kind)).toBe(output));
  it("ảnh bị chặn hiện chữ alt", () => {
    const root = show("![sơ đồ](http://a.test/i.png) ![ok](https://a.test/i.png)");
    expect([...root.querySelectorAll("img")].map((i) => [i.alt, i.getAttribute("loading")])).toEqual([["ok", "lazy"]]);
    expect(root.textContent).toContain("sơ đồ");
  });
});

describe("cú pháp", () => {
  it("GFM: bảng, task list, gạch ngang, blockquote, code", () => {
    const root = show("| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n\n~~old~~ **bold** _it_ `x`\n\n> quote");
    expect(screen.getByRole("table")).toBeTruthy();
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((b) => [b.checked, b.disabled])).toEqual([[true, true], [false, true]]);
    for (const selector of ["del", "strong", "em", "code", "blockquote"]) expect(root.querySelector(selector)).toBeTruthy();
  });
  it("khối code có nút Copy, code inline thì không", () => {
    const root = show("```ts\nconst a = 1;\n```\n\n`x`");
    expect(screen.getAllByRole("button", { name: "Copy" })).toHaveLength(1);
    expect(root.querySelector("pre")!.textContent).toBe("const a = 1;");
    expect(root.querySelector("p > code")!.textContent).toBe("x");
  });
  it("link ngoài mở tab mới, link trong app thì không", () => {
    show("[out](https://a.test) [in](/knowledge/x) [slashes](//evil.test/x)");
    const out = screen.getByRole("link", { name: "out" });
    expect([out.getAttribute("target"), out.getAttribute("rel")]).toEqual(["_blank", "noopener noreferrer"]);
    expect(screen.getByRole("link", { name: "in" }).getAttribute("target")).toBeNull();
    expect(screen.getByRole("link", { name: "slashes" }).getAttribute("target")).toBe("_blank");
  });
});

describe("heading", () => {
  it("ID duy nhất, không dấu, không đụng ID của trang", () => {
    const root = show("# Content\n## Cài đặt\n## Cài đặt\n### ???\n#### Deep");
    expect([...root.querySelectorAll("h1,h2,h3,h4")].map((h) => h.id))
      .toEqual(["h-content", "h-cai-dat", "h-cai-dat-2", "h-section", "h-deep"]);
    const anchors = screen.getAllByRole("link", { name: "Link to this section" });
    expect(anchors[1]!.getAttribute("href")).toBe("/#h-cai-dat");
  });
  it("báo H1–H3 kèm chữ và cấp", () => {
    const onHeadings = vi.fn();
    show("# A\n## B `c`\n### D\n#### E", onHeadings);
    expect(onHeadings).toHaveBeenLastCalledWith([
      { id: "h-a", text: "A", level: 1 }, { id: "h-b-c", text: "B c", level: 2 }, { id: "h-d", text: "D", level: 3 },
    ]);
  });
  it("chú thích GFM giữ ID của nó", () => {
    const root = show("x[^1]\n\n[^1]: note");
    expect(root.querySelector("#footnote-label")).toBeTruthy();
  });
});
