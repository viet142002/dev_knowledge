# DevSpace Public Knowledge UI Implementation Plan (giai đoạn 4c/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ai cũng đọc được nội dung đã publish trên web: danh sách có filter, trang đọc, favorites, bài mới ở trang chủ, điều hướng theo category và tag.

**Architecture:** Chỉ sửa `apps/web`, dùng API public của 4a qua `api()` và TanStack Query đã có. Filter nằm trong query string. Trang đọc đẩy breadcrumb và title riêng lên `AppLayout` qua một context nhỏ.

**Tech Stack:** React 19.3, React Router 8.5, TanStack Query 5, Tailwind 4.3, lucide-react, Vitest 4.1 + Testing Library (jsdom).

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§9, §12, §14, §15; FRD §3.4, §4.6, §6.3)

## Phạm vi

Markdown, highlight, TOC, anchor, copy code thuộc giai đoạn 5. Tìm kiếm (`q`), command palette, meta SEO thuộc giai đoạn 6. Tool ở trang chủ thuộc giai đoạn 7. API và database không đổi.

## Global Constraints

- Node `>=24.15`, npm 11, `typescript` `~6.0.3`, `vitest` `~4.1.0`.
- Dependency mới duy nhất: `lucide-react@^1` cho `@devspace/web`.
- `apps/web` chỉ phụ thuộc `@devspace/shared`; bản build không kéo theo Zod (`test/bundle.test.ts`).
- Không sửa `apps/worker`, `packages/core`, `packages/shared`.
- Giao diện tiếng Anh. Tên test và README tiếng Việt.
- CSP giữ nguyên; nội dung bài chỉ hiện dạng text, không `dangerouslySetInnerHTML`.
- Filter nằm trong query string. `GET /knowledge` nhận `type`, `category`, `tag` (lặp, tối đa 10), `language`, `favorite`, `sort` (`published` mặc định, `updated`, `title`), `page`, `pageSize` (tối đa 50).
- Dùng được bằng bàn phím, input có label, rộng từ 360 px. Lỗi API và lỗi mạng có thông báo và nút "Try again".
- JavaScript tải ban đầu dưới 250 KB gzip.
- Không đọc hay ghi `.dev.vars`.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. URL filter rác (`type` lạ, `page=abc`, 12 tag, slug 300 ký tự): giá trị lạ bị bỏ, không hiện màn lỗi 400. Test ở Task 1.
2. URL trỏ tới category hoặc tag không còn: trang rỗng, ô filter không nói dối là "All", có "Clear filters". Test ở Task 1.
3. Bài đã unpublish hoặc đổi slug: "Article not found"; chuyển giữa hai bài thì title và breadcrumb của bài cũ không còn. Test ở Task 3.
4. Cây category hỏng (cha không tồn tại, vòng): breadcrumb không treo. Test ở Task 3.
5. Danh sách category hoặc tag tải lỗi: vẫn đọc được bài. Test ở Task 3 và 4.

## Quyết định của plan (cần duyệt)

| Quyết định | Lý do |
|---|---|
| Nội dung bài hiện nguyên văn Markdown | Renderer làm ở giai đoạn 5 |
| Icon category chọn từ danh sách khoảng 30 tên Lucide; tên khác thì không vẽ | Nạp mọi icon theo tên thêm hàng nghìn chunk |
| Điều hướng Knowledge chỉ hiện ở `/knowledge*` và `/favorites` | Trang khác không phải tải category, tag |
| "Getting Started" hiện khi `GET /knowledge/getting-started` thành công | API không lọc theo slug; khi chưa có bài, console có một dòng 404 |
| Danh sách và bài dùng cache trình duyệt 60 giây | Đúng §9; owner có thể thấy bản cũ tối đa 60 giây sau khi publish |
| Category và tag vẫn đọc bỏ qua cache, TanStack Query giữ 60 giây | Admin thấy thay đổi ngay mà trang đọc không gọi lại liên tục |
| `/favorites` không có filter | Danh sách chọn lọc ngắn |

## Cấu trúc file (trong `apps/web/src`)

| File | Trách nhiệm |
|---|---|
| `modules/knowledge/filters.ts` | Đọc và ghi filter trong URL |
| `modules/knowledge/KnowledgeList.tsx` | Tải và hiện một trang danh sách |
| `modules/knowledge/{KnowledgeListPage,FavoritesPage,ArticlePage}.tsx` | Từng trang |
| `modules/knowledge/{KnowledgeNav.tsx,categoryIcons.ts}` | Điều hướng con, icon |
| `modules/knowledge/taxonomy.ts` | Thêm `categoryChain` |
| `layout/pageHeader.ts` | Context cho breadcrumb và title của trang |
| `ui.tsx` | Thêm `Pagination`, `formatDate` |
| `pages/HomePage.tsx` | Giới thiệu và bài mới |

---

### Task 1: Danh sách `/knowledge`

**Files:**
- Create: `apps/web/src/modules/knowledge/{filters.ts,KnowledgeList.tsx,KnowledgeListPage.tsx}`
- Modify: `apps/web/src/ui.tsx`, `apps/web/src/modules/admin/ArticleListPage.tsx`, `apps/web/src/modules/knowledge/taxonomy.ts`, `apps/web/src/routes.tsx`, `apps/web/test/{api.ts,setup.ts,auth.test.tsx}`
- Test: `apps/web/test/knowledgeList.test.tsx`

**Interfaces (Produces):**

```ts
// ui.tsx
export const formatDate: (ms: number) => string; // en-US, dateStyle "medium"
export function Pagination(props: { page: number; pages: number; onChange(page: number): void }): ReactNode; // "Previous", "Page X of Y", "Next"
// modules/knowledge/filters.ts
export interface ListFilters { type?: KnowledgeType; category?: string; tags: string[]; language?: ProgrammingLanguage; sort: "published" | "updated" | "title"; page: number }
export function readFilters(params: URLSearchParams): ListFilters;
export function toParams(filters: ListFilters): URLSearchParams; // thứ tự type, category, tag (lặp), language, sort, page; bỏ sort "published" và page 1
// modules/knowledge/KnowledgeList.tsx
export function KnowledgeList(props: { search: string; emptyText: string; onPage(page: number): void }): ReactNode; // GET /knowledge?<search>
```

- `readFilters` bỏ giá trị lạ: `type`, `language`, `sort` ngoài hằng; `category`, `tag` không khớp `^[a-z0-9]+(-[a-z0-9]+)*$` hoặc dài hơn 200; tag trùng; quá 10 tag; `page` không phải safe integer ≥1.
- Query key `["public","list",search]`, `staleTime: 60_000`, gọi `api()` không đặt `cache`.
- Request luôn gửi `page`, kể cả 1 (URL thì bỏ). Ô filter không bị tháo ra khi danh sách đang tải.
- Mỗi mục: link title tới `/knowledge/<slug>`, summary, type, language, tên category (link `/knowledge?category=<slug>`), tag (link `/knowledge?tag=<slug>`), ngày publish. "Page X of Y" với Y ≥ 1.
- Trang: h1 "Knowledge". Select "Type", "Language", "Category" (cây thụt lề; lựa chọn đầu "All"), "Sort" ("Newest", "Recently updated", "Title"). Tag là checkbox trong `<details>` có summary "Tags". Đổi filter về trang 1.
- Slug category trong URL không có trong danh sách: select có thêm option `Unknown: <slug>` đang chọn (khi danh sách còn đang tải thì option đó chỉ hiện slug). Tag lạ trong URL cũng hiện thành checkbox `Unknown: <slug>` đang chọn. Có filter nào thì hiện nút "Clear filters".
- Lọc theo category có mô tả thì hiện tên (h2) và mô tả.
- `taxonomy.ts`: thêm `staleTime: 60_000` (ghi từ admin vẫn invalidate).
- `ArticleListPage` dùng `Pagination` và `formatDate`.
- `test/api.ts` thêm `publicDefault(url: string): Response` (categories, tags rỗng; `/knowledge` trang rỗng; `/knowledge/:slug` 404; còn lại `{ authenticated: false }`) và `summary(patch?: Partial<KnowledgeSummary>): KnowledgeSummary` (mặc định `id "k1"`, `title "Hello"`, `slug "hello"`, `summary "About hello"`, `type "hook"`, `language "typescript"`, `categoryId null`, `tags []`, `isFavorite false`, `updatedAt 2`, `publishedAt 1`). `setup.ts` dùng `publicDefault` làm fetch mặc định; trong `auth.test.tsx`, URL không phải `/auth/` hay `/admin/` trả `publicDefault(url)`.

- [ ] **Step 1: Viết test thất bại**

```tsx
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json, mockApi, offline, pageOf, summary } from "./api";
import { renderAt } from "./render";

const categories = [
  { id: "w", name: "Web", slug: "web", parentId: null, description: "Web docs", icon: null, sortOrder: 0 },
  { id: "r", name: "React", slug: "react", parentId: "w", description: "", icon: null, sortOrder: 0 },
];
const tags = [{ id: "a", name: "Alpha", slug: "alpha" }, { id: "b", name: "Beta", slug: "beta" }];
const open = (path = "/knowledge", handlers = {}) => {
  const server = mockApi({
    "GET /categories": json(categories), "GET /tags": json(tags),
    "GET /knowledge": json(pageOf([summary({ categoryId: "r", tags: [tags[0]!] })])),
    "GET /knowledge/getting-started": json({ error: { code: "not_found", message: "x" } }, 404),
    ...handlers,
  });
  return { server, router: renderAt(path) };
};
const sent = (server: ReturnType<typeof mockApi>) => server.sent("GET /knowledge").at(-1)!.url.searchParams;
const select = (name: string) => screen.getByRole("combobox", { name }) as HTMLSelectElement;
const main = () => within(screen.getByRole("main"));

describe("danh sách kiến thức", () => {
  it("hiện bài với link tới bài, category và tag", async () => {
    open();
    expect((await main().findByRole("link", { name: "Hello" })).getAttribute("href")).toBe("/knowledge/hello");
    expect((await main().findByRole("link", { name: "React" })).getAttribute("href")).toBe("/knowledge?category=react");
    expect(main().getByRole("link", { name: "Alpha" }).getAttribute("href")).toBe("/knowledge?tag=alpha");
    expect(main().getByText("About hello")).toBeTruthy();
    expect(screen.getByText("Page 1 of 1")).toBeTruthy();
  });
  it("gửi filter lấy từ URL", async () => {
    const { server } = open("/knowledge?type=hook&category=web&tag=alpha&tag=beta&language=typescript&sort=title&page=2");
    await screen.findByRole("heading", { level: 2, name: "Web" });
    expect(sent(server).getAll("tag")).toEqual(["alpha", "beta"]);
    expect(Object.fromEntries(sent(server))).toMatchObject({ type: "hook", category: "web", language: "typescript", sort: "title", page: "2" });
    expect([select("Type").value, select("Category").value, select("Sort").value]).toEqual(["hook", "web", "title"]);
    expect(screen.getByText("Web docs")).toBeTruthy();
  });
  it("đổi filter về trang 1 và ghi vào URL", async () => {
    const { server, router } = open("/knowledge?page=2");
    await screen.findByRole("checkbox", { name: "Beta" });
    fireEvent.change(select("Type"), { target: { value: "note" } });
    await waitFor(() => expect(sent(server).get("type")).toBe("note"));
    expect(sent(server).get("page")).toBe("1");
    fireEvent.click(screen.getByRole("checkbox", { name: "Beta" }));
    await waitFor(() => expect(sent(server).getAll("tag")).toEqual(["beta"]));
    expect(router.state.location.search).toBe("?type=note&tag=beta");
  });
  it("bỏ giá trị lạ trong URL", async () => {
    const many = Array.from({ length: 12 }, (_, i) => `tag=t${i}`).join("&");
    const { server } = open(`/knowledge?type=zzz&language=cobol&sort=x&page=abc&category=${"a".repeat(300)}&tag=Bad%20Tag&${many}`);
    await main().findByRole("link", { name: "Hello" });
    expect(sent(server).getAll("tag")).toEqual(Array.from({ length: 10 }, (_, i) => `t${i}`));
    expect([...new Set(sent(server).keys())].sort()).toEqual(["page", "tag"]);
    expect(sent(server).get("page")).toBe("1");
  });
  it("category và tag không còn: hiện đúng filter, xóa được", async () => {
    const { router } = open("/knowledge?category=gone&tag=old", { "GET /knowledge": json(pageOf([])) });
    await screen.findByText("No articles found.");
    await waitFor(() => expect(select("Category").selectedOptions[0]!.textContent).toBe("Unknown: gone"));
    expect(((await screen.findByRole("checkbox", { name: "Unknown: old" })) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });
  it("Next sang trang sau", async () => {
    const { server } = open("/knowledge", { "GET /knowledge": json(pageOf([summary()], 21)) });
    await screen.findByText("Page 1 of 2");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(sent(server).get("page")).toBe("2"));
  });
  it("lỗi tải: thử lại được", async () => {
    const { server } = open("/knowledge", { "GET /knowledge": offline });
    const retry = await main().findByRole("button", { name: "Try again" });
    server.routes["GET /knowledge"] = json(pageOf([summary()]));
    fireEvent.click(retry);
    expect(await main().findByRole("link", { name: "Hello" })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Chạy, thấy fail**: `npx vitest run apps/web/test/knowledgeList.test.tsx`.
- [ ] **Step 3: Viết code**, đổi route `knowledge` từ placeholder sang `KnowledgeListPage` (khai báo như route cha có `handle` title "Knowledge" với index, để Task 3 thêm `:slug`).
- [ ] **Step 4: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 5: Commit** `feat(web): add public knowledge list with filters`

---

### Task 2: Favorites và trang chủ

**Files:**
- Create: `apps/web/src/modules/knowledge/FavoritesPage.tsx`
- Modify: `apps/web/src/pages/HomePage.tsx`, `apps/web/src/routes.tsx`
- Test: `apps/web/test/favoritesHome.test.tsx`

**Interfaces:** Consumes `KnowledgeList`, `readFilters`, `api`.

- `/favorites`: h1 "Favorites"; request `favorite=true&page=N`; tham số khác trong URL bị bỏ; rỗng: "No favorites yet.".
- `/`: h1 "DevSpace", câu "A developer knowledge library and browser tools.", h2 "Recent articles" (`GET /knowledge?pageSize=5`, link title), link "All knowledge" tới `/knowledge`; rỗng: "No articles yet."; lỗi: `ErrorNotice` có thử lại, heading vẫn còn.

- [ ] **Step 1: Viết test thất bại**

```tsx
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fail, json, mockApi, offline, pageOf, summary } from "./api";
import { renderAt } from "./render";

const shell = { "GET /categories": json([]), "GET /tags": json([]), "GET /knowledge/getting-started": fail(404, "not_found") };
const main = () => within(screen.getByRole("main"));

describe("favorites", () => {
  it("chỉ lấy bài favorite, giữ khi sang trang", async () => {
    const server = mockApi({ ...shell, "GET /knowledge": json(pageOf([summary()], 21)) });
    renderAt("/favorites?type=hook&favorite=false");
    await main().findByRole("link", { name: "Hello" });
    const params = () => Object.fromEntries(server.sent("GET /knowledge").at(-1)!.url.searchParams);
    expect(params()).toEqual({ favorite: "true", page: "1" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(params()).toEqual({ favorite: "true", page: "2" }));
  });
  it("rỗng", async () => {
    mockApi({ ...shell, "GET /knowledge": json(pageOf([])) });
    renderAt("/favorites");
    expect(await screen.findByText("No favorites yet.")).toBeTruthy();
  });
});

describe("trang chủ", () => {
  it("hiện 5 bài mới nhất", async () => {
    const server = mockApi({ "GET /knowledge": json(pageOf([summary()])) });
    renderAt("/");
    expect((await main().findByRole("link", { name: "Hello" })).getAttribute("href")).toBe("/knowledge/hello");
    expect(main().getByRole("link", { name: "All knowledge" }).getAttribute("href")).toBe("/knowledge");
    expect(server.sent("GET /knowledge")[0]!.url.searchParams.get("pageSize")).toBe("5");
  });
  it("lỗi tải vẫn còn trang, thử lại được", async () => {
    const server = mockApi({ "GET /knowledge": offline });
    renderAt("/");
    const retry = await main().findByRole("button", { name: "Try again" });
    expect(screen.getByRole("heading", { level: 1, name: "DevSpace" })).toBeTruthy();
    server.routes["GET /knowledge"] = json(pageOf([]));
    fireEvent.click(retry);
    expect(await screen.findByText("No articles yet.")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** **Step 3: Viết code.** **Step 4: Chạy, thấy pass**: `npx vitest run apps/web`.
- [ ] **Step 5: Commit** `feat(web): add favorites page and recent articles`

---

### Task 3: Trang đọc `/knowledge/:slug`

**Files:**
- Create: `apps/web/src/layout/pageHeader.ts`, `apps/web/src/modules/knowledge/{ArticlePage.tsx,useArticle.ts}`
- Modify: `apps/web/src/layout/{AppLayout,Breadcrumbs}.tsx`, `apps/web/src/modules/knowledge/taxonomy.ts`, `apps/web/src/routes.tsx`, `apps/web/test/{api.ts,routes.test.tsx}`
- Test: `apps/web/test/article.test.tsx`

**Interfaces (Produces):**

```ts
// layout/Breadcrumbs.tsx
export interface Crumb { title: string; to: string }
// layout/pageHeader.ts
export interface PageHeader { crumbs: Crumb[]; documentTitle: string }
export const PageHeaderContext: Context<(header: PageHeader | null) => void>;
/** Thay breadcrumb và title khi trang đang hiện; null thì dùng của route. */
export function usePageHeader(header: PageHeader | null): void;
// modules/knowledge/taxonomy.ts
/** Gốc đứng đầu; dừng ở cha không tồn tại hoặc ID lặp lại. */
export function categoryChain(all: CategoryDto[], id: string | null): CategoryDto[];
// modules/knowledge/useArticle.ts
export const useArticle: (slug: string) => UseQueryResult<PublicKnowledge>; // key ["public","item",slug], staleTime 60_000
```

- Route `knowledge/:slug` không có `handle` title (title do trang đặt).
- `useArticle` gọi `/knowledge/<slug>` với slug đã `encodeURIComponent`.
- Tải xong: h1 title; summary; metadata (type, language, "Published <ngày>", "Updated <ngày>", tag link, "★ Favorite" khi `isFavorite`); nội dung trong `<div className="whitespace-pre-wrap break-words">{contentMarkdown}</div>`; có `sourceUrl` thì link "Source" (`target="_blank"`, `rel="noopener noreferrer"`).
- Header: crumbs "Knowledge" (`/knowledge`), mỗi category trong chuỗi (`/knowledge?category=<slug>`), title bài (đường dẫn bài). `documentTitle` = `seoTitle ?? title`.
- 404: h1 "Article not found", link "Back to knowledge", `documentTitle` "Article not found". Lỗi khác: `ErrorNotice` có thử lại. Đang tải: "Loading…", header của route (chỉ "Knowledge").
- Category tải lỗi hay chưa xong: bài vẫn hiện, breadcrumb bỏ phần category.
- `routes.test.tsx`: bỏ `/knowledge/abc` khỏi nhóm "trang không tìm thấy". `test/api.ts` thêm `published(patch?: Partial<PublicKnowledge>): PublicKnowledge` (= `summary()` cộng `contentMarkdown "Body"`, `sourceUrl null`, `seoTitle null`, `seoDescription null`, `createdAt 1`).

- [ ] **Step 1: Viết test thất bại**

```tsx
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
    expect(document.title).toBe("Hello SEO · DevSpace");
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
```

- [ ] **Step 2: Chạy, thấy fail.**
- [ ] **Step 3: Viết code.** `AppLayout` giữ `header` bằng `useState`, truyền setter ổn định qua `PageHeaderContext`; crumbs = `header?.crumbs ?? useCrumbs()`, title = `header?.documentTitle ?? crumbs.at(-1)?.title`. `usePageHeader` đặt trong effect (phụ thuộc `JSON.stringify(header)`) và trả cleanup đặt `null`.
- [ ] **Step 4: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 5: Commit** `feat(web): add article page with category breadcrumbs`

---

### Task 4: Điều hướng Knowledge và icon category

**Files:**
- Create: `apps/web/src/modules/knowledge/{KnowledgeNav.tsx,categoryIcons.ts}`
- Modify: `apps/web/package.json`, `package-lock.json`, `apps/web/src/layout/NavLinks.tsx`, `apps/web/src/modules/admin/CategoriesPage.tsx`
- Test: `apps/web/test/knowledgeNav.test.tsx`

**Interfaces:**

```ts
// categoryIcons.ts
export const CATEGORY_ICONS: Record<string, LucideIcon>; // khóa: atom, book-open, box, braces, bug, cloud, code, cpu, database, file-text, flask-conical, folder, git-branch, globe, hash, layers, lightbulb, lock, monitor, network, package, palette, rocket, server, settings, shield, smartphone, terminal, wrench, zap
// KnowledgeNav.tsx
export function KnowledgeNav(props: { onNavigate?: () => void }): ReactNode;
```

- `NavLinks` render `KnowledgeNav` dưới nav "Main" khi pathname là `/favorites` hoặc `/knowledge` hay bắt đầu bằng `/knowledge/`.
- `<nav aria-label="Knowledge">`: "Getting Started" (chỉ khi `useArticle("getting-started")` có data), "All Knowledge", "Favorites"; `<details>` "Categories" (mở sẵn, cây thụt lề bằng padding, icon `aria-hidden`) và `<details>` "Tags". Link category `/knowledge?category=<slug>`, tag `/knowledge?tag=<slug>`; link đang chọn có `aria-current="page"`. Bấm link gọi `onNavigate`.
- Category hoặc tag lỗi: một `ErrorNotice` có thử lại trong nav; phần còn lại vẫn dùng được.
- `CategoriesPage`: ô "Icon" có `list` trỏ tới `<datalist>` các tên trên.

- [ ] **Step 1: Cài**: `npm install lucide-react@^1 -w @devspace/web`.
- [ ] **Step 2: Viết test thất bại**

```tsx
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fail, json, mockApi, offline, pageOf, published } from "./api";
import { renderAt } from "./render";

const c = (id: string, name: string, parentId: string | null, icon: string | null = null) =>
  ({ id, name, slug: id, parentId, description: "", icon, sortOrder: 0 });
const handlers = {
  "GET /categories": json([c("web", "Web", null, "globe"), c("react", "React", "web", "nope")]),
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
    expect(sub().getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/knowledge", "/favorites", "/knowledge?category=web", "/knowledge?category=react", "/knowledge?tag=alpha",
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
  it.each(["/", "/settings", "/tools"])("%s không có điều hướng con, không tải category", async (path) => {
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
    const icon = await screen.findByRole("combobox", { name: "Icon" });
    const options = document.getElementById(icon.getAttribute("list")!)!.querySelectorAll("option");
    expect([...options].map((o) => o.value)).toContain("book-open");
  });
});
```

- [ ] **Step 3: Chạy, thấy fail.** **Step 4: Viết code.** Ô có `list` mang role `combobox`: sửa `apps/web/test/categories.test.tsx` nếu test nào tìm "Icon" bằng `textbox`. jsdom giữ drawer và sidebar cùng lúc nên test cũ tìm link theo tên trên trang knowledge phải giới hạn trong đúng `nav`.
- [ ] **Step 5: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 6: Commit** `feat(web): add knowledge navigation and category icons`

---

### Task 5: README và kiểm tra trên trình duyệt

**Files:** Modify: `README.md`

- [ ] **Step 1: README**: giai đoạn 4c/8; trang `/knowledge`, `/knowledge/:slug`, `/favorites`; nội dung hiện nguyên văn Markdown tới giai đoạn 5; bài slug `getting-started` hiện thành "Getting Started"; danh sách icon ở `categoryIcons.ts`.
- [ ] **Step 2: Toàn bộ kiểm tra**: `npm run lint`, `npm run typecheck`, `npm test` — PASS. Ghi kích thước gzip chunk đầu (dưới 250 KB).
- [ ] **Step 3: Chạy thật trên D1 tạm** (như Task 8 của plan 4b: thư mục `$STATE` trong scratchpad, `wrangler dev` với `--var` test, session test). Tạo category lồng nhau, tag, bài (có một bài `getting-started`, một favorite, một bài nháp) qua `/admin`; rồi xóa cookie và kiểm tra: danh sách và filter, nút Back, trang đọc, breadcrumb, favorites, trang chủ, bài nháp trả "Article not found", rộng 360 px, drawer, theme tối. Console không có lỗi CSP.
- [ ] **Step 4: Dừng server, commit** `docs: describe public knowledge pages`
