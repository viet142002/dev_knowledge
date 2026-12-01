# DevSpace Rendering và Editor Implementation Plan (giai đoạn 5/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bài viết hiện thành Markdown đầy đủ (highlight, copy code, anchor, mục lục) và editor dùng CodeMirror với preview, split view, toolbar.

**Architecture:** Chỉ sửa `apps/web`. Một renderer (`react-markdown`) dùng chung cho trang đọc và preview, được lazy-load; Shiki nạp sau và chỉ nạp ngôn ngữ cần. CodeMirror nằm trong chunk editor đã lazy-load, nhận và trả chuỗi Markdown như textarea hiện tại nên luồng lưu không đổi.

**Tech Stack:** React 19.3, react-markdown 10, remark-gfm 4, Shiki 4 (JavaScript regex engine), CodeMirror 6, Tailwind 4.3, Vitest 4.1 + Testing Library (jsdom).

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§8, §12, §14, §15, §16; FRD §3.2, §4.6–4.8)

## Phạm vi

Tìm kiếm và SEO thuộc giai đoạn 6, tool giai đoạn 7, hoàn thiện giai đoạn 8. API, database, `shared` không đổi.

## Global Constraints

- Node `>=24.15`, npm 11, `typescript` `~6.0.3`, `vitest` `~4.1.0`.
- Dependency mới, chỉ cho `@devspace/web`: `react-markdown@^10`, `remark-gfm@^4`, `shiki@^4`, `@shikijs/langs@^4`, `@shikijs/themes@^4`, `@codemirror/state@^6`, `@codemirror/view@^6`, `@codemirror/commands@^6`, `@codemirror/language@^6`, `@codemirror/lang-markdown@^6`.
- Không `rehype-raw`, không `dangerouslySetInnerHTML`; raw HTML không được render.
- Link chỉ `http`, `https`, `mailto`, đường dẫn tương đối và anchor. Ảnh ngoài chỉ `https`.
- CSP giữ nguyên (`script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' https: data:`). Shiki dùng JavaScript regex engine, không WASM. Không script hay tài nguyên bên thứ ba.
- Highlight chỉ cho `PROGRAMMING_LANGUAGES`; ngôn ngữ khác hiện text thường.
- JavaScript tải ban đầu dưới 250 KB gzip; renderer, highlighter và editor nạp lười.
- Dùng được bằng bàn phím, mọi ô có tên truy cập được, rộng từ 360 px.
- Giao diện tiếng Anh. Tên test và README tiếng Việt. Không đọc hay ghi `.dev.vars`.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. Markdown thù địch (raw HTML; link `javascript:`, `data:`, viết hoa, chèn tab, mã hóa entity; ảnh `http:`): không phần tử hay URL nguy hiểm nào vào DOM. Test ở Task 1.
2. Heading trùng nhau, heading tên "Content" (đụng `id="content"` của layout), tiếng Việt, chỉ có ký hiệu: id duy nhất, không đụng id của trang. Test ở Task 1.
3. Highlight chậm về sau khi code đã đổi, hoặc chunk ngôn ngữ tải lỗi: không bao giờ hiện code cũ; lỗi thì hiện text thường. Test ở Task 2.
4. Mở URL có `#anchor` khi nội dung chưa tải: cuộn tới sau khi render. Test ở Task 3.
5. Editor: nội dung đổi từ ngoài (phản hồi Save, Load latest, Discard) phải hiện trong CodeMirror, không đè chữ đang gõ; nội dung CRLF mở lên không bị coi là chưa lưu; đang tạo bài thì khóa. Test ở Task 4.

## Quyết định của plan (cần duyệt)

| Quyết định | Lý do |
|---|---|
| Style Markdown viết bằng CSS riêng, không thêm `@tailwindcss/typography` | Vài chục dòng là đủ |
| ID heading là `h-` cộng slug không dấu | Không đụng ID của layout |
| Link ngoài mở tab mới; link bắt đầu bằng `/` đi trong app | Xem preview không làm mất bài đang sửa |
| Ảnh chỉ nhận `https` hoặc cùng origin; còn lại hiện chữ alt | §8; `data:` không cần |
| Mục lục gồm H1–H3, hiện khi có từ 2 heading; bên phải ở màn rất rộng, còn lại thu gọn trên đầu bài | FRD §3.2 |
| Toolbar chỉ chèn thêm định dạng, bỏ bằng Ctrl+Z | Bật tắt thông minh không được yêu cầu |
| Chế độ Preview ẩn editor chứ không tháo | Giữ con trỏ và lịch sử undo |
| Theme highlight `github-light` và `github-dark` | Đủ tương phản cho cả hai theme |

## Cấu trúc file (trong `apps/web`)

| File | Trách nhiệm |
|---|---|
| `src/modules/markdown/Markdown.tsx` | Renderer dùng chung, báo danh sách heading |
| `src/modules/markdown/{urls.ts,headings.ts}` | Lọc URL; gắn ID heading |
| `src/modules/markdown/{highlight.ts,CodeBlock.tsx}` | Shiki; khối code và nút Copy |
| `src/modules/markdown/LazyMarkdown.tsx` | `lazy` + `Suspense` |
| `src/modules/knowledge/TableOfContents.tsx` | Mục lục |
| `src/modules/admin/editor/{MarkdownEditor.tsx,format.ts,ContentField.tsx}` | CodeMirror; lệnh toolbar; chế độ, toolbar, preview |
| `src/styles.css` | Style `.markdown` |
| `test/markdownEditor.ts` | Thao tác CodeMirror trong test |

---

### Task 1: Renderer Markdown an toàn và trang đọc

**Files:**
- Create: `apps/web/src/modules/markdown/{Markdown.tsx,LazyMarkdown.tsx,urls.ts,headings.ts}`
- Modify: `apps/web/package.json`, `package-lock.json`, `apps/web/src/modules/knowledge/ArticlePage.tsx`, `apps/web/src/styles.css`, `apps/web/test/{article.test.tsx,render.tsx}`
- Test: `apps/web/test/markdown.test.tsx`

**Interfaces (Produces):**

```ts
// urls.ts
/** Trả URL nếu được phép, chuỗi rỗng nếu không. Phân giải bằng new URL(url, location.origin). */
export function safeUrl(url: string, kind: "href" | "src"): string;
// headings.ts
export function rehypeHeadingIds(): (tree: Root) => void; // h1–h6 chưa có id: "h-" + (slugify(text) || "section"), trùng thì thêm -2, -3
// Markdown.tsx
export interface Heading { id: string; text: string; level: number }
export default function Markdown(props: { content: string; onHeadings?(headings: Heading[]): void }): ReactNode;
// LazyMarkdown.tsx: cùng props, Suspense fallback "Loading…"
export function LazyMarkdown(props: ComponentProps<typeof Markdown>): ReactNode;
```

- `href` được phép: protocol `http:`, `https:`, `mailto:`. `src`: `https:` hoặc cùng origin.
- Link: URL khác origin thì `<a target="_blank" rel="noopener noreferrer">`; cùng origin và bắt đầu bằng `/` hoặc `#` thì `<Link>` của React Router; đường dẫn tương đối khác dùng `<a>` thường; URL bị chặn hiện chữ không có link. `mailto:` dùng `<a>` thường.
- Ảnh: `loading="lazy"`; URL bị chặn hiện `alt` dạng chữ.
- Bảng nằm trong khung cuộn ngang. Mỗi heading có ID kèm link "#" (`aria-label="Link to this section"`) tới chính nó.
- `onHeadings` gọi trong effect sau khi render, đọc từ DOM các `h1, h2, h3` có id bắt đầu bằng `h-`; `text` không gồm dấu "#".
- Gốc là `<div className="markdown">`. CSS `.markdown`: cỡ chữ và khoảng cách cho H1–H6, đoạn, danh sách (có dấu đầu dòng), task list, blockquote, bảng viền, code inline, `pre` cuộn ngang, ảnh `max-width: 100%`, chữ dài không tràn (`overflow-wrap: anywhere`); đủ cho theme tối.
- `ArticlePage` thay khối text bằng `<LazyMarkdown content={contentMarkdown} />`.

- [ ] **Step 1: Cài** các dependency của `react-markdown` và `remark-gfm`: `npm install react-markdown@^10 remark-gfm@^4 -w @devspace/web`.
- [ ] **Step 2: Viết test thất bại `apps/web/test/markdown.test.tsx`**

```tsx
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
    ["href", "/knowledge/x", "/knowledge/x"], ["href", "#h-a", "#h-a"],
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
  it("link ngoài mở tab mới, link trong app thì không", () => {
    show("[out](https://a.test) [in](/knowledge/x)");
    const out = screen.getByRole("link", { name: "out" });
    expect([out.getAttribute("target"), out.getAttribute("rel")]).toEqual(["_blank", "noopener noreferrer"]);
    expect(screen.getByRole("link", { name: "in" }).getAttribute("target")).toBeNull();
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
```

- [ ] **Step 3: Chạy, thấy fail**: `npx vitest run apps/web/test/markdown.test.tsx`.
- [ ] **Step 4: Viết renderer, CSS, gắn vào `ArticlePage`.** Trong `article.test.tsx`: nội dung giờ nạp lười nên chờ bằng `findBy*`; "# Heading" thành heading; `<script>` vẫn là chữ. `render.tsx` import tĩnh `Markdown` để lần nạp đầu không làm quá giờ.
- [ ] **Step 5: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 6: Commit** `feat(web): render articles as safe markdown`

---

### Task 2: Highlight và nút Copy

**Files:**
- Create: `apps/web/src/modules/markdown/{highlight.ts,CodeBlock.tsx}`
- Modify: `apps/web/package.json`, `package-lock.json`, `apps/web/src/modules/markdown/Markdown.tsx`, `apps/web/src/styles.css`
- Test: `apps/web/test/{highlight.test.ts,codeBlock.test.tsx}`

**Interfaces:**

```ts
// highlight.ts
export function resolveLanguage(name: string | null): ProgrammingLanguage | null;
export interface Token { content: string; htmlStyle?: Record<string, string> }
export function highlight(code: string, language: ProgrammingLanguage): Promise<Token[][]>; // mỗi phần tử là một dòng
// CodeBlock.tsx
export function CodeBlock(props: { code: string; language: string | null }): ReactNode;
```

- Alias (không phân biệt hoa thường): `ts`→typescript, `js`, `mjs`, `cjs`→javascript, `sh`, `shell`, `zsh`→bash, `py`→python, `kt`→kotlin, `golang`→go, `rs`→rust, `cs`, `c#`→csharp, `yml`→yaml, `md`→markdown, `htm`→html.
- `highlight` dùng `createHighlighterCore` + `createJavaScriptRegexEngine`, một highlighter dùng chung; grammar nạp bằng `import("@shikijs/langs/<tên>")` viết tường minh cho từng ngôn ngữ (để Vite tách chunk); `codeToTokens` với `themes: { light: "github-light", dark: "github-dark" }`, `defaultColor: false`. Nạp lỗi thì lần sau thử lại được (không giữ promise hỏng).
- `CodeBlock`: ngay lập tức hiện code dạng text; có token đúng với `code` và `language` hiện tại thì thay bằng `<span style={htmlStyle}>`. Lỗi thì giữ text.
- Nút "Copy" gọi `navigator.clipboard.writeText(code)`; thành công "Copied", lỗi "Copy failed", báo qua `role="status"`. `type="button"`. Hiện tên ngôn ngữ gốc nếu có.
- Renderer ghi đè `pre`: lấy code (bỏ một xuống dòng cuối) và tên ngôn ngữ từ class `language-*`. Code inline không đổi.
- CSS: `.markdown pre span { color: var(--shiki-light) }`, `.dark .markdown pre span { color: var(--shiki-dark) }`.

- [ ] **Step 1: Cài**: `npm install shiki@^4 @shikijs/langs@^4 @shikijs/themes@^4 -w @devspace/web`.
- [ ] **Step 2: Viết test thất bại**

```ts
// apps/web/test/highlight.test.ts
// @vitest-environment jsdom
import { PROGRAMMING_LANGUAGES } from "@devspace/shared";
import { describe, expect, it } from "vitest";
import { highlight, resolveLanguage } from "../src/modules/markdown/highlight";

describe("highlight", () => {
  it("nạp và tô được mọi ngôn ngữ trong danh sách", async () => {
    for (const language of PROGRAMMING_LANGUAGES) {
      const lines = await highlight('a = "b"\nc', language);
      expect(lines, language).toHaveLength(2);
      expect(lines.flat().map((t) => t.content).join(""), language).toBe('a = "b"c');
    }
  }, 60_000);
  it("token mang màu của cả hai theme", async () => {
    const [line] = await highlight("const a = 1;", "typescript");
    expect(Object.keys(line![0]!.htmlStyle!)).toEqual(expect.arrayContaining(["--shiki-light", "--shiki-dark"]));
  });
  it.each([["ts", "typescript"], ["TSX", "tsx"], ["sh", "bash"], ["c#", "csharp"], ["yml", "yaml"], ["go", "go"]])(
    "%s là %s", (name, language) => expect(resolveLanguage(name)).toBe(language));
  it.each([null, "", "cobol", "constructor", "toString"])("%j không highlight", (name) =>
    expect(resolveLanguage(name)).toBeNull());
});
```

```tsx
// apps/web/test/codeBlock.test.tsx
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CodeBlock } from "../src/modules/markdown/CodeBlock";
import { highlight, type Token } from "../src/modules/markdown/highlight";

vi.mock("../src/modules/markdown/highlight", async (original) => ({
  ...(await original<typeof import("../src/modules/markdown/highlight")>()), highlight: vi.fn(),
}));
const pending: ((lines: Token[][]) => void)[] = [];
beforeEach(() => {
  pending.length = 0;
  vi.mocked(highlight).mockReset().mockImplementation(() => new Promise((done) => pending.push(done)));
});
const lines = (text: string): Token[][] => [[{ content: text, htmlStyle: { "--shiki-light": "#000" } }]];
const pre = () => document.querySelector("pre")!;

describe("khối code", () => {
  it("hiện text ngay, tô màu khi xong", async () => {
    render(<CodeBlock code="a" language="ts" />);
    expect(pre().textContent).toBe("a");
    await act(async () => pending[0]!(lines("a")));
    expect(pre().querySelector("span")!.getAttribute("style")).toContain("--shiki-light");
  });
  it("kết quả cũ về muộn không đè code mới", async () => {
    const view = render(<CodeBlock code="old" language="ts" />);
    view.rerender(<CodeBlock code="new" language="ts" />);
    await act(async () => pending[0]!(lines("old")));
    expect(pre().textContent).toBe("new");
  });
  it("highlight lỗi thì giữ text", async () => {
    vi.mocked(highlight).mockRejectedValue(new Error("chunk"));
    await act(async () => void render(<CodeBlock code="a" language="ts" />));
    expect(pre().textContent).toBe("a");
  });
  it("ngôn ngữ lạ không gọi highlight", () => {
    render(<CodeBlock code="a" language="cobol" />);
    expect(highlight).not.toHaveBeenCalled();
    expect(screen.getByText("cobol")).toBeTruthy();
  });
  it.each([["Copied", () => Promise.resolve()], ["Copy failed", () => Promise.reject(new Error("no"))]])(
    "Copy: %s", async (text, result) => {
      const writeText = vi.fn(result);
      // jsdom has no clipboard.
      Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
      render(<CodeBlock code={"a\n  b"} language={null} />);
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      expect(await screen.findByText(text)).toBeTruthy();
      expect(writeText).toHaveBeenCalledWith("a\n  b");
    });
});
```

- [ ] **Step 3: Chạy, thấy fail.** **Step 4: Viết code**; thêm vào `markdown.test.tsx` test: khối ```` ```ts ```` có nút "Copy" và `pre` giữ đúng code, code inline không có nút.
- [ ] **Step 5: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck`, `npm run lint`, `npm run build` (không có file `.wasm` trong `dist`).
- [ ] **Step 6: Commit** `feat(web): highlight code blocks and add copy button`

---

### Task 3: Mục lục và anchor trên trang đọc

**Files:**
- Create: `apps/web/src/modules/knowledge/TableOfContents.tsx`
- Modify: `apps/web/src/modules/knowledge/ArticlePage.tsx`, `apps/web/src/layout/AppLayout.tsx`, `apps/web/test/setup.ts`
- Test: `apps/web/test/toc.test.tsx`

**Interfaces:** Consumes `Heading`, `LazyMarkdown`'s `onHeadings`. Produces `TableOfContents(props: { headings: Heading[] })`.

- `<nav aria-label="On this page">` chứa `<details>` summary "On this page"; mở sẵn khi `matchMedia("(min-width: 80rem)")` khớp. Mỗi mục là `<Link to={{ hash: id }}>`, thụt theo cấp. Dưới 2 heading thì không hiện.
- Màn từ 80rem: mục lục là cột phải, dính khi cuộn; khung nội dung của layout rộng ra khi có mục lục (CSS `:has`). Hẹp hơn: nằm trên nội dung bài.
- Sau khi nội dung render, nếu URL có hash thì `scrollIntoView()` phần tử có id đó (giải mã `decodeURIComponent`, hash hỏng thì bỏ qua). Chuyển bài thì mục lục cũ không còn.
- `setup.ts` thêm `Element.prototype.scrollIntoView ??= () => {}`.

- [ ] **Step 1: Viết test thất bại**

```tsx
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
```

- [ ] **Step 2: Chạy, thấy fail.** **Step 3: Viết code** (giữ headings kèm slug của bài để không hiện mục lục cũ). **Step 4: Chạy, thấy pass**: `npx vitest run apps/web`.
- [ ] **Step 5: Commit** `feat(web): add table of contents and heading anchors`

---

### Task 4: CodeMirror thay textarea

**Files:**
- Create: `apps/web/src/modules/admin/editor/MarkdownEditor.tsx`, `apps/web/test/markdownEditor.ts`
- Modify: `apps/web/package.json`, `package-lock.json`, `apps/web/src/modules/admin/editor/Editor.tsx`, `apps/web/test/{setup.ts,editor.test.tsx,editorActions.test.tsx}`
- Test: `apps/web/test/markdownEditor.test.tsx`

**Interfaces (Produces):**

```ts
export function MarkdownEditor(props: {
  value: string; onChange(value: string): void; disabled: boolean;
  labelledBy: string; invalid: boolean; describedBy?: string;
  viewRef?: RefObject<EditorView | null>;
}): ReactNode;
```

- `EditorView` tạo một lần; extension: `history`, `defaultKeymap`, `historyKeymap`, `markdown()`, `syntaxHighlighting(defaultHighlightStyle)` (theme tối dùng style đọc được), `EditorView.lineWrapping`. Không bind `indentWithTab` (Tab rời được editor). Không bind Mod-s.
- Người dùng sửa thì gọi `onChange(doc)`. `value` đổi từ ngoài (sau khi chuẩn hóa `\r\n`) khác doc thì thay doc, giữ con trỏ trong giới hạn, không gọi `onChange`.
- `disabled`: `EditorState.readOnly` và `EditorView.editable.of(false)` (qua `Compartment`) vì `fieldset disabled` không khóa contenteditable.
- `contentAttributes`: `aria-labelledby`, `aria-invalid`, `aria-describedby`, `spellcheck="false"`.
- `Editor` truyền `disabled={!meta && write.isPending}`; nhãn là phần tử chữ "Content (Markdown)", bấm vào thì focus editor; lỗi `contentMarkdown` hiện bên dưới.
- `setup.ts` bổ sung các API jsdom thiếu mà CodeMirror gọi (`Range.prototype.getClientRects`, `getBoundingClientRect`).
- Test cũ dùng ô "Content (Markdown)" chuyển sang helper dưới đây.

- [ ] **Step 1: Cài**: `npm install @codemirror/state@^6 @codemirror/view@^6 @codemirror/commands@^6 @codemirror/language@^6 @codemirror/lang-markdown@^6 -w @devspace/web`.
- [ ] **Step 2: Viết helper `apps/web/test/markdownEditor.ts`**

```ts
import { EditorView } from "@codemirror/view";
import { act, screen } from "@testing-library/react";

export const editorBox = () => screen.getByRole("textbox", { name: "Content (Markdown)" });
export const editorView = () => EditorView.findFromDOM(editorBox())!;
export const markdownText = () => editorView().state.doc.toString();
export const typeMarkdown = (text: string) => act(() => {
  const view = editorView();
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, userEvent: "input" });
});
```

- [ ] **Step 3: Viết test thất bại `apps/web/test/markdownEditor.test.tsx`**

```tsx
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { article, deferred, fail, json, mockApi } from "./api";
import { editorBox, markdownText, typeMarkdown } from "./markdownEditor";
import { renderAt } from "./render";

const taxonomy = { "GET /categories": json([]), "GET /tags": json([]) };
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const open = async (initial = article(), handlers = {}) => {
  const server = mockApi({ ...taxonomy, "GET /admin/knowledge/k1": json(initial), ...handlers });
  renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
  return server;
};
const sentContent = (server: ReturnType<typeof mockApi>) =>
  (server.sent("PATCH /admin/knowledge/k1").at(-1)!.body as { fields: { contentMarkdown: string } }).fields.contentMarkdown;

describe("editor Markdown", () => {
  it("hiện nội dung đã lưu; sửa thì lưu được bằng Ctrl+S trong editor", async () => {
    const server = await open(article(), { "PATCH /admin/knowledge/k1": json(article({ updatedAt: 200 }, { contentMarkdown: "# New" })) });
    expect(markdownText()).toBe("Body");
    expect(button("Save").disabled).toBe(true);
    await typeMarkdown("# New");
    expect(button("Save").disabled).toBe(false);
    fireEvent.keyDown(editorBox(), { key: "s", ctrlKey: true });
    await waitFor(() => expect(sentContent(server)).toBe("# New"));
    await screen.findByText("Saved");
  });
  it("nội dung CRLF mở lên không bị coi là chưa lưu", async () => {
    await open(article({}, { contentMarkdown: "a\r\nb" }));
    expect(markdownText()).toBe("a\nb");
    expect(button("Save").disabled).toBe(true);
  });
  it("Discard và Load latest thay nội dung trong editor", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const server = await open(article({ status: "published", hasDraft: true }), {
      "DELETE /admin/knowledge/k1/draft": json(article({ status: "published", updatedAt: 90 }, { contentMarkdown: "Live" })),
      "PATCH /admin/knowledge/k1": fail(409, "conflict"),
    });
    fireEvent.click(button("Discard changes"));
    await waitFor(() => expect(markdownText()).toBe("Live"));
    await typeMarkdown("Local");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    server.routes["GET /admin/knowledge/k1"] = json(article({ updatedAt: 300 }, { contentMarkdown: "Remote" }));
    fireEvent.click(await screen.findByRole("button", { name: "Load latest version" }));
    await waitFor(() => expect(markdownText()).toBe("Remote"));
  });
  it("gõ tiếp khi đang Save không bị phản hồi đè", async () => {
    const slow = deferred();
    await open(article(), { "PATCH /admin/knowledge/k1": slow.handler });
    await typeMarkdown("sent");
    fireEvent.click(button("Save"));
    await typeMarkdown("typed later");
    await act(async () => slow.resolve(Response.json(article({ updatedAt: 200 }, { contentMarkdown: "sent" }))));
    await screen.findByText("Saved");
    expect(markdownText()).toBe("typed later");
  });
  it("khóa trong lúc tạo bài", async () => {
    const slow = deferred();
    mockApi({ ...taxonomy, "POST /admin/knowledge": slow.handler });
    renderAt("/admin/knowledge/new");
    await screen.findByRole("heading", { level: 1, name: "New article" });
    expect(editorBox().getAttribute("contenteditable")).toBe("true");
    fireEvent.click(button("Save"));
    await waitFor(() => expect(editorBox().getAttribute("contenteditable")).toBe("false"));
    await act(async () => slow.resolve(Response.json({ error: { code: "internal", message: "x" } }, { status: 500 })));
    await waitFor(() => expect(editorBox().getAttribute("contenteditable")).toBe("true"));
  });
  it("lỗi nội dung gắn với editor", async () => {
    await open(article(), { "PATCH /admin/knowledge/k1": fail(400, "validation", { contentMarkdown: "Content is required" }) });
    await typeMarkdown(" ");
    fireEvent.click(button("Save"));
    const message = await screen.findByText("Content is required");
    expect(editorBox().getAttribute("aria-invalid")).toBe("true");
    expect(editorBox().getAttribute("aria-describedby")).toBe(message.id);
  });
});
```

- [ ] **Step 4: Chạy, thấy fail.** **Step 5: Viết code, sửa test cũ.** **Step 6: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 7: Commit** `feat(web): use CodeMirror in the article editor`

---

### Task 5: Chế độ xem và toolbar

**Files:**
- Create: `apps/web/src/modules/admin/editor/{format.ts,ContentField.tsx}`
- Modify: `apps/web/src/modules/admin/editor/Editor.tsx`, `apps/web/src/layout/AppLayout.tsx`
- Test: `apps/web/test/{format.test.ts,contentField.test.tsx}`

**Interfaces:**

```ts
// format.ts
export type FormatAction = "bold" | "italic" | "heading" | "link" | "list" | "table" | "code";
export function format(state: EditorState, action: FormatAction, language?: string): TransactionSpec;
// ContentField.tsx
export function ContentField(props: { value: string; onChange(value: string): void; disabled: boolean; error?: string }): ReactNode;
```

- `format` làm việc trên vùng chọn chính; kết quả mẫu theo test. `heading`, `list` áp cho mọi dòng chạm vùng chọn (`heading` thay dấu `#` sẵn có bằng `## `; `list` bỏ qua dòng đã có `- `). `table`, `code` luôn bắt đầu ở dòng mới. Rào code dài hơn chuỗi backtick dài nhất trong vùng chọn.
- `ContentField`: nhóm nút chế độ "Edit", "Split", "Preview" (`aria-pressed`, mặc định Edit); toolbar `role="toolbar"` `aria-label="Formatting"` với "Bold", "Italic", "Heading", "Link", "List", "Table", "Code block" và select "Code language" ("None" + `PROGRAMMING_LANGUAGES`). Nút đều `type="button"`, bấm xong focus lại editor; chế độ Preview thì khóa toolbar.
- Preview dùng `LazyMarkdown` với `useDeferredValue(value)`; rỗng hiện "Nothing to preview.". Editor chỉ bị ẩn (`hidden`) khi Preview. Split: hai cột từ `lg`, hẹp hơn xếp dọc; khung layout rộng ra như trang có mục lục.
- Lỗi hiện dưới cả khối, thấy được ở mọi chế độ.

- [ ] **Step 1: Viết test thất bại**

```ts
// apps/web/test/format.test.ts
import { EditorSelection, EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { format, type FormatAction } from "../src/modules/admin/editor/format";

/** "|" marks the selection ends. */
const run = (marked: string, action: FormatAction, language?: string) => {
  const from = marked.indexOf("|");
  const last = marked.lastIndexOf("|");
  const to = last === from ? from : last - 1;
  const state = EditorState.create({ doc: marked.replaceAll("|", ""), selection: EditorSelection.range(from, to) });
  const next = state.update(format(state, action, language)).state;
  const { from: a, to: b } = next.selection.main;
  return { doc: next.doc.toString(), selected: next.sliceDoc(a, b) };
};

describe("format", () => {
  it.each<[string, FormatAction, string, string]>([
    ["a |b| c", "bold", "a **b** c", "b"],
    ["|", "bold", "**bold text**", "bold text"],
    ["|b|", "italic", "_b_", "b"],
    ["see |docs|", "link", "see [docs](url)", "url"],
    ["|", "link", "[link text](url)", "url"],
  ])("%j %s", (input, action, doc, selected) => expect(run(input, action)).toEqual({ doc, selected }));
  it("heading cho mọi dòng, thay cấp cũ", () => expect(run("|# a\nb|\nc", "heading").doc).toBe("## a\n## b\nc"));
  it("list không lặp dấu", () => expect(run("|- a\nb|", "list").doc).toBe("- a\n- b"));
  it("table bắt đầu dòng mới", () =>
    expect(run("x|", "table").doc).toBe("x\n| Column 1 | Column 2 |\n| --- | --- |\n|  |  |\n"));
  it("code block có ngôn ngữ", () => expect(run("|a = 1|", "code", "python").doc).toBe("```python\na = 1\n```\n"));
  it("rào dài hơn backtick bên trong", () => expect(run("|```js\n```|", "code").doc).toBe("````\n```js\n```\n````\n"));
});
```

```tsx
// apps/web/test/contentField.test.tsx
import { EditorSelection } from "@codemirror/state";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { article, fail, json, mockApi } from "./api";
import { editorBox, editorView, markdownText, typeMarkdown } from "./markdownEditor";
import { renderAt } from "./render";

const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const open = async (handlers = {}) => {
  const server = mockApi({ "GET /categories": json([]), "GET /tags": json([]), "GET /admin/knowledge/k1": json(article()), ...handlers });
  renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
  return server;
};
const hidden = () => document.querySelector(".cm-editor")!.closest("[hidden]") !== null;

describe("chế độ xem và toolbar", () => {
  it("Preview hiện nội dung chưa lưu và giữ editor", async () => {
    await open();
    await typeMarkdown("## Xem thử");
    fireEvent.click(button("Preview"));
    expect(await screen.findByRole("heading", { level: 2, name: /Xem thử/ })).toBeTruthy();
    expect(hidden()).toBe(true);
    expect(button("Bold").disabled).toBe(true);
    fireEvent.click(button("Edit"));
    expect(hidden()).toBe(false);
    expect(markdownText()).toBe("## Xem thử");
  });
  it("Split hiện cả hai và cập nhật theo chữ gõ", async () => {
    await open();
    fireEvent.click(button("Split"));
    await typeMarkdown("**live**");
    expect(hidden()).toBe(false);
    await waitFor(() => expect(document.querySelector(".markdown strong")?.textContent).toBe("live"));
    expect(button("Split").getAttribute("aria-pressed")).toBe("true");
  });
  it("preview rỗng", async () => {
    await open();
    await typeMarkdown("");
    fireEvent.click(button("Preview"));
    expect(await screen.findByText("Nothing to preview.")).toBeTruthy();
  });
  it("toolbar sửa vùng chọn, đánh dấu chưa lưu, không gửi form", async () => {
    const server = await open();
    act(() => editorView().dispatch({ selection: EditorSelection.range(0, 4) }));
    fireEvent.click(button("Bold"));
    expect(markdownText()).toBe("**Body**");
    expect(button("Save").disabled).toBe(false);
    expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(0);
    fireEvent.change(screen.getByRole("combobox", { name: "Code language" }), { target: { value: "typescript" } });
    fireEvent.click(button("Code block"));
    expect(markdownText()).toContain("```typescript\n");
  });
  it("lỗi nội dung vẫn thấy khi Preview", async () => {
    await open({ "PATCH /admin/knowledge/k1": fail(413, "content_too_large", { contentMarkdown: "Too large" }) });
    await typeMarkdown("x");
    fireEvent.click(button("Preview"));
    fireEvent.click(button("Save"));
    expect((await screen.findByText("Too large")).closest("[hidden]")).toBeNull();
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** **Step 3: Viết code.** **Step 4: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 5: Commit** `feat(web): add editor preview, split view and toolbar`

---

### Task 6: Kiểm tra bundle, README, trình duyệt

**Files:** Modify: `apps/web/test/bundle.test.ts`, `README.md`

- [ ] **Step 1: Thêm vào `bundle.test.ts`**: (a) `dist` không có file `.wasm`; (b) mọi script và stylesheet mà `dist/index.html` nạp (kể cả `modulepreload`) cộng lại dưới `250 * 1024` byte gzip (`gzipSync`). Kiểm chứng test bắt được lỗi bằng cách tạm hạ ngưỡng xuống 1 và thấy fail.
- [ ] **Step 2: README**: giai đoạn 5/8; Markdown được hỗ trợ, ngôn ngữ highlight, quy tắc link và ảnh; editor có Edit/Split/Preview; chưa có search và tool.
- [ ] **Step 3: Toàn bộ kiểm tra**: `npm run lint`, `npm run typecheck`, `npm test` — PASS. Ghi kích thước gzip chunk đầu và chunk editor.
- [ ] **Step 4: Chạy thật trên D1 tạm** (như plan 4b Task 8). Soạn bài có đủ cú pháp §4.7, khối code nhiều ngôn ngữ, bảng rộng, link và ảnh bị chặn; kiểm tra Edit/Split/Preview, toolbar, gõ tiếng Việt có dấu, Ctrl+S, publish; trang đọc: highlight sáng và tối, Copy, mục lục rộng và hẹp, mở URL có hash, rộng 360 px. Console không có lỗi CSP.
- [ ] **Step 5: Dừng server, commit** `docs: describe markdown rendering and editor`
