# DevSpace Admin UI Implementation Plan (giai đoạn 4b/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Owner quản lý được toàn bộ nội dung trên web: dashboard, danh sách bài, editor (textarea) với vòng đời đầy đủ, category và tag.

**Architecture:** `apps/web` gọi API của giai đoạn 4a qua một client nhỏ ném `ApiError`; TanStack Query lo tải và tải lại. Trang admin nằm sau một layout route kiểm tra đăng nhập và được lazy-load. Editor giữ state cục bộ (bản đang gõ và bản server trả về gần nhất), nên lỗi hay phản hồi muộn không bao giờ xóa chữ đang gõ.

**Tech Stack:** React 19.3, React Router 8.5, TanStack Query 5, Tailwind 4.3, Vitest 4.1 + Testing Library (jsdom).

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§6, §7, §9, §12, §14, §15)

## Phạm vi

4b cũ tách hai plan: **4b** (plan này) là trang admin; **4c** là `/knowledge`, `/knowledge/:slug`, `/favorites`, điều hướng con và breadcrumb theo category. Markdown, preview, CodeMirror thuộc giai đoạn 5; "Rebuild search index" thuộc giai đoạn 6. API và database không đổi.

## Global Constraints

- Node `>=24.15`, npm 11, `typescript` `~6.0.3`, `vitest` `~4.1.0`.
- Dependency mới duy nhất: `@tanstack/react-query@^5` cho `@devspace/web`. Thêm `@devspace/shared` (workspace) vào `apps/web`.
- `apps/web` chỉ phụ thuộc `@devspace/shared`.
- Giao diện tiếng Anh. Tên test và README tiếng Việt.
- CSP giữ nguyên (`default-src 'self'`, `connect-src 'self'`); không script hay tài nguyên bên thứ ba.
- Dùng được bằng bàn phím; mọi input có label; lỗi gắn với input bằng `aria-invalid` và `aria-describedby`; rộng từ 360 px.
- Lỗi API và lỗi mạng hiện thông báo; chỗ tải dữ liệu có nút "Try again".
- Mỗi request ghi bài gửi `updatedAt` đang biết, trừ favorite.
- JavaScript tải ban đầu dưới 250 KB gzip: mọi trang admin trừ cổng đăng nhập được lazy-load.
- Không sửa `apps/worker` và `packages/core`. Không đọc hay ghi `.dev.vars`.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. Ghi thất bại giữa chừng (mất mạng, 401, 409, 413, 500): chữ đã gõ còn nguyên, bấm lại được. Test ở Task 4.
2. Gõ tiếp trong lúc đang Save: phản hồi về không đè chữ mới, trang vẫn coi là chưa lưu, lần Save sau dùng phiên bản mới. Test ở Task 4.
3. Bấm favorite khi đang có thay đổi chưa lưu: form không đổi và editor không nhận `updatedAt` mới (nếu nhận, Save sau sẽ ghi đè bản của tab khác). Test ở Task 5.
4. Tag hoặc category bị xóa sau khi mở editor: bỏ lựa chọn đã mất, báo người dùng, Save lại được. Test ở Task 5.
5. `GET /categories` và `/tags` có cache trình duyệt 60 giây: sau khi tạo hay xóa phải thấy ngay. Test ở Task 6 và 7.

## Quyết định của plan (cần duyệt)

| Quyết định | Lý do |
|---|---|
| Chưa dùng shadcn/ui, React Hook Form (FRD §8.1) | Form này làm được bằng input HTML và `useState`; hộp xác nhận tạo một diablog modal xác nhận. Thêm sau khi có component HTML không làm được (command palette) |
| 401 không đổi trạng thái đăng nhập; hiện link đăng nhập mở tab mới | Đổi trạng thái sẽ tháo editor và mất chữ |
| Bài mới chỉ có "Save"; Publish sau khi đã tạo | API tạo và publish là hai request |
| Save bị khóa khi bài đã có và không có thay đổi | Tránh tạo bản nháp giống hệt bản đã publish |
| Unpublish bị khóa khi còn thay đổi chưa lưu | Server unpublish theo bản đã lưu |
| Tìm trong danh sách chạy khi bấm Enter hoặc nút Search | Không cần debounce |
| Icon category là ô nhập tên; vẽ icon ở 4c | Trang admin chưa cần vẽ |
| Kiểm tra trên trình duyệt dùng D1 tạm và session test tự tạo | Không đụng dữ liệu local và không đăng nhập GitHub hộ |

## Cấu trúc file (trong `apps/web`)

| File | Trách nhiệm |
|---|---|
| `src/api/client.ts` | `api()`, `ApiError` |
| `src/api/ErrorNotice.tsx` | Hiện lỗi API, nút thử lại, link đăng nhập lại |
| `src/ui.tsx` | Class dùng chung, `Field` |
| `src/modules/knowledge/taxonomy.ts` | `useCategories`, `useTags`, `categoryTree` (4c dùng lại) |
| `src/modules/admin/AdminGate.tsx` | Cổng đăng nhập, điều hướng admin |
| `src/modules/admin/{AdminPage,ArticleListPage,CategoriesPage,TagsPage}.tsx` | Từng trang |
| `src/modules/admin/editor/{EditorPage,Editor,fields,useUnsavedWarning}.ts(x)` | Tải bài; form và hành động; chuyển đổi và so sánh field; cảnh báo rời trang |
| `test/api.ts` | `fetch` giả theo route |

---

### Task 1: API client, query provider, UI dùng chung

**Files:**
- Create: `apps/web/src/api/client.ts`, `apps/web/src/api/ErrorNotice.tsx`, `apps/web/src/ui.tsx`, `apps/web/test/api.ts`
- Modify: `apps/web/package.json`, `package-lock.json`, `apps/web/src/layout/AppLayout.tsx`
- Test: `apps/web/test/client.test.tsx`

**Interfaces (Produces):**

```ts
// src/api/client.ts
export class ApiError extends Error {
  constructor(status: number, code: string, message: string, fields?: Record<string, string>);
  readonly status: number; readonly code: string; readonly fields: Record<string, string>; // mặc định {}
}
export function api<T>(path: string, options?: { method?: "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; cache?: RequestCache }): Promise<T>;
// src/api/ErrorNotice.tsx
export function ErrorNotice(props: { error: unknown; onRetry?: () => void }): ReactNode; // error null/undefined thì không hiện
// src/ui.tsx
export const BUTTON: string; export const INPUT: string;
export function Field(props: { label: string; error?: string;
  children: (control: { id: string; "aria-invalid": boolean; "aria-describedby"?: string; className: string }) => ReactNode }): ReactNode;
// Lỗi của Field là <p> thường, không role="alert" (ErrorNotice là alert duy nhất).
```

- `api("/tags")` gọi `fetch("/api/v1/tags", …)`; có `body` thì gửi JSON kèm `Content-Type: application/json`; 204 trả `undefined`.
- Lỗi server `{ error: { code, message, fields? } }` thành `ApiError`; key `fields.title` đổi thành `title` (lỗi Zod có tiền tố, lỗi domain thì không).
- `fetch` ném lỗi: `status 0`, `code "network"`. Response không phải JSON đúng dạng (kể cả 200): `code "internal"`, giữ `status`.
- `ErrorNotice` là `role="alert"`. Chữ: status 0 "Could not reach the server. Check your connection and try again."; 401 "Your session has expired." kèm link "Sign in again" (`href="/api/v1/auth/github"`, `target="_blank"`, `rel="noopener"`); code `conflict` "This article was changed somewhere else. Your text is still here: copy anything you need, then load the latest version."; status ≥500 hoặc code `internal` "Something went wrong. Try again."; còn lại dùng `message` của server. Có `onRetry` thì thêm nút "Try again".
- `AppLayout` bọc nội dung bằng `QueryClientProvider`, client tạo bằng `useState`, mặc định `queries: { retry: false, networkMode: "always", refetchOnWindowFocus: false }`, `mutations: { networkMode: "always" }`.

- [ ] **Step 1: Cài dependency**

Run: `npm install @tanstack/react-query@^5 -w @devspace/web` rồi thêm `"@devspace/shared": "*"` vào dependencies của web và chạy `npm install`.
Expected: `npm ls zod` chỉ một bản.

- [ ] **Step 2: Viết test helper `apps/web/test/api.ts`**

```ts
import type { AdminKnowledge, KnowledgeFields, Page } from "@devspace/shared";
import { vi } from "vitest";

type Handler = (request: { url: URL; body: unknown }) => Response | Promise<Response>;
interface Call { key: string; url: URL; body: unknown; init?: RequestInit }

/** Stubs fetch with "METHOD /path" routes (without /api/v1). Signed in unless overridden. */
export function mockApi(handlers: Record<string, Handler> = {}) {
  const calls: Call[] = [];
  const routes: Record<string, Handler> = { "GET /auth/me": json({ authenticated: true }), ...handlers };
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const key = `${init?.method ?? "GET"} ${url.pathname.replace("/api/v1", "")}`;
    const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ key, url, body, init });
    const handler = routes[key];
    if (!handler) throw new Error(`unexpected request: ${key}`);
    return handler({ url, body });
  }));
  return { routes, sent: (key: string) => calls.filter((call) => call.key === key) };
}
export function json(body: unknown, status = 200): Handler {
  return () => Response.json(body, { status });
}
export const fail = (status: number, code: string, fields?: Record<string, string>): Handler =>
  json({ error: { code, message: `server: ${code}`, fields } }, status);
export const noContent: Handler = () => new Response(null, { status: 204 });
export const offline: Handler = () => { throw new TypeError("offline"); };
export function deferred() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((done) => { resolve = done; });
  return { handler: (() => promise) satisfies Handler, resolve };
}
export const pageOf = <T>(items: T[], total = items.length, page = 1): Page<T> => ({ items, page, pageSize: 20, total });
export const article = (patch: Partial<AdminKnowledge> = {}, fields: Partial<KnowledgeFields> = {}): AdminKnowledge => ({
  id: "k1", status: "draft", isFavorite: false, hasDraft: false, createdAt: 1, updatedAt: 100,
  publishedAt: null, publishedSlug: null, ...patch,
  fields: {
    title: "Hello", slug: "hello", summary: "", type: "note", contentMarkdown: "Body", language: null,
    categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null, ...fields,
  },
});
```

- [ ] **Step 3: Viết test thất bại `apps/web/test/client.test.tsx`**

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../src/api/client";
import { ErrorNotice } from "../src/api/ErrorNotice";
import { fail, json, mockApi, noContent, offline } from "./api";

const error = (path = "/x") => api(path).then(() => { throw new Error("no error"); }, (e: ApiError) => e);

describe("api", () => {
  it("gửi body JSON và trả JSON", async () => {
    const server = mockApi({ "POST /tags": json({ id: "t" }, 201) });
    await expect(api("/tags", { method: "POST", body: { name: "A" } })).resolves.toEqual({ id: "t" });
    const [call] = server.sent("POST /tags");
    expect(call!.url.pathname).toBe("/api/v1/tags");
    expect(call!.body).toEqual({ name: "A" });
    expect(new Headers(call!.init?.headers).get("content-type")).toBe("application/json");
  });
  it("204 trả undefined", async () => {
    mockApi({ "DELETE /tags/t": noContent });
    await expect(api("/tags/t", { method: "DELETE" })).resolves.toBeUndefined();
  });
  it("lỗi server giữ status, code và bỏ tiền tố fields.", async () => {
    mockApi({ "GET /x": fail(400, "validation", { "fields.title": "Too long", slug: "Bad" }) });
    expect(await error()).toMatchObject({ status: 400, code: "validation", fields: { title: "Too long", slug: "Bad" } });
  });
  it("mất mạng", async () => {
    mockApi({ "GET /x": offline });
    expect(await error()).toMatchObject({ status: 0, code: "network", fields: {} });
  });
  it.each([200, 503])("response %i không phải JSON", async (status) => {
    mockApi({ "GET /x": () => new Response("<!doctype html>", { status }) });
    expect(await error()).toMatchObject({ status, code: "internal" });
  });
});

describe("ErrorNotice", () => {
  it("401 có link đăng nhập mở tab mới", () => {
    render(<ErrorNotice error={new ApiError(401, "unauthorized", "x")} />);
    const link = screen.getByRole("link", { name: "Sign in again" });
    expect([link.getAttribute("href"), link.getAttribute("target")]).toEqual(["/api/v1/auth/github", "_blank"]);
  });
  it.each([
    [new ApiError(0, "network", "x"), /Could not reach the server/],
    [new ApiError(409, "conflict", "x"), /changed somewhere else/],
    [new ApiError(500, "internal", "x"), /Something went wrong/],
    [new ApiError(409, "category_in_use", "Category still has items"), /Category still has items/],
  ])("%o", (value, text) => {
    render(<ErrorNotice error={value} />);
    expect(screen.getByRole("alert").textContent).toMatch(text);
  });
  it("có nút thử lại khi được truyền onRetry", () => {
    const onRetry = vi.fn();
    render(<ErrorNotice error={new ApiError(0, "network", "x")} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
```

- [ ] **Step 4: Chạy, thấy fail**: `npx vitest run apps/web` — FAIL vì chưa có `src/api/client`.
- [ ] **Step 5: Viết `client.ts`, `ErrorNotice.tsx`, `ui.tsx`, thêm provider vào `AppLayout`** theo Interfaces.
- [ ] **Step 6: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck` — PASS.
- [ ] **Step 7: Commit** `feat(web): add API client and shared form pieces`

---

### Task 2: Cổng admin, route và dashboard

**Files:**
- Create: `apps/web/src/modules/admin/AdminGate.tsx`
- Modify: `apps/web/src/modules/admin/AdminPage.tsx`, `apps/web/src/routes.tsx`, `apps/web/test/auth.test.tsx`
- Test: `apps/web/test/admin.test.tsx`

**Interfaces:**
- Consumes: Task 1; `useAuth()`.
- Produces: route `admin` có `Component: AdminGate`, `handle: { title: "Admin" }`, con gồm index (dashboard). Task 3–7 thêm con vào đây: `knowledge` (title "Articles") > index, `new` ("New article"), `:id` ("Edit article"); `categories` ("Categories"); `tags` ("Tags"). Trang con khai báo bằng `React.lazy`, dưới một `<Suspense fallback={<p>Loading…</p>}>` trong `AdminGate`. Task nào thêm trang lazy thì import tĩnh trang đó trong `test/render.tsx` để lần tải đầu không làm `findBy*` quá giờ.

- `AdminGate`: chưa `signedIn` thì hiện h1 "Admin" và ba trạng thái như `AdminPage` hiện tại (đang kiểm tra, link "Sign in with GitHub", lỗi + "Try again"), không render `Outlet`. Đã đăng nhập: `<nav aria-label="Admin">` với "Dashboard" `/admin`, "Articles" `/admin/knowledge`, "Categories" `/admin/categories`, "Tags" `/admin/tags`, rồi `Outlet`.
- Dashboard (`AdminPage`): h1 "Admin"; "You are signed in." và "Sign out" như cũ; "Published: N", "Drafts: N" (từ `total` của `/admin/knowledge?status=…&pageSize=1`); "Recently updated" 5 bài (`/admin/knowledge?pageSize=5`) link tới `/admin/knowledge/:id`; link "New article". Lỗi tải hiện một `ErrorNotice` chung, "Try again" tải lại cả ba; Sign out vẫn dùng được khi list lỗi.

- [ ] **Step 1: Viết test thất bại `apps/web/test/admin.test.tsx`**

```tsx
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
```

- [ ] **Step 2: Chạy, thấy fail**: `npx vitest run apps/web/test/admin.test.tsx`.
- [ ] **Step 3: Viết `AdminGate`, sửa `AdminPage` và `routes.tsx`.** Trong `auth.test.tsx`: `api()` trả `{ items: [], page: 1, pageSize: 20, total: 0 }` cho URL chứa `/admin/`; test "chỉ gọi /me một lần" đếm riêng lời gọi có URL `/api/v1/auth/me`.
- [ ] **Step 4: Chạy, thấy pass**: `npx vitest run apps/web`.
- [ ] **Step 5: Commit** `feat(web): gate admin pages and add dashboard`

---

### Task 3: Danh sách bài

**Files:**
- Create: `apps/web/src/modules/admin/ArticleListPage.tsx`
- Modify: `apps/web/src/routes.tsx`
- Test: `apps/web/test/articleList.test.tsx`

**Interfaces:** Consumes Task 1–2, `Page<AdminKnowledgeSummary>`, `KNOWLEDGE_STATUSES`.

- h1 "Articles", link "New article". Filter nằm trong query string: `status`, `q`, `page`. Giá trị lạ bị bỏ (`status` ngoài hằng, `page` không phải số nguyên ≥1 thành 1, `q` cắt 200 ký tự); request luôn gửi `page`.
- Select "Status" (All, Draft, Published); `<form role="search">` với ô "Search titles" và nút "Search". Đổi status hoặc search đưa về trang 1. Ô search theo đúng URL khi bấm Back.
- Mỗi dòng: link title, type, "Draft" hoặc "Published", "Unpublished changes" khi `hasDraft`, ngày cập nhật, nút "Favorite <title>" có `aria-pressed` gọi `PUT /admin/knowledge/:id/favorite` rồi tải lại list; lỗi hiện `ErrorNotice`.
- "No articles found." khi rỗng. Nút "Previous"/"Next" và "Page X of Y" (Y ≥ 1).

- [ ] **Step 1: Viết test thất bại**

```tsx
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
```

- [ ] **Step 2: Chạy, thấy fail.** **Step 3: Viết trang** (`useSearchParams`, query key `["admin", "list", params]`). **Step 4: Chạy, thấy pass.**
- [ ] **Step 5: Commit** `feat(web): add admin article list`

---

### Task 4: Editor — tải, tạo, lưu, cảnh báo chưa lưu

**Files:**
- Create: `apps/web/src/modules/knowledge/taxonomy.ts`, `apps/web/src/modules/admin/editor/{EditorPage.tsx,Editor.tsx,fields.ts,useUnsavedWarning.ts}`
- Modify: `apps/web/src/routes.tsx`
- Test: `apps/web/test/editor.test.tsx`

**Interfaces (Produces):**

```ts
// modules/knowledge/taxonomy.ts
export const useCategories: () => UseQueryResult<CategoryDto[]>; // key ["taxonomy","categories"], api(..., { cache: "reload" })
export const useTags: () => UseQueryResult<TagDto[]>;            // key ["taxonomy","tags"], tương tự
/** Cha trước con, anh em giữ thứ tự của API. Mục có cha không tồn tại bị coi là gốc. */
export function categoryTree(all: CategoryDto[]): { category: CategoryDto; depth: number }[];
// editor/fields.ts
export const EMPTY_FIELDS: KnowledgeFields; // type "note", chuỗi rỗng, mảng rỗng, còn lại null
export function sameFields(a: KnowledgeFields, b: KnowledgeFields): boolean; // không tính thứ tự tagIds
// editor/useUnsavedWarning.ts: beforeunload + useBlocker (đổi pathname) hỏi confirm("Leave without saving? Your changes will be lost.")
export function useUnsavedWarning(dirty: boolean): { leave(to: string, options?: { replace?: boolean }): void }; // chuyển trang không hỏi
// editor/Editor.tsx
export function Editor(props: { initial: AdminKnowledge | null }): ReactNode;
```

- `EditorPage` phục vụ cả `new` và `:id`. Bài có sẵn: query `["admin","item",id]` với `gcTime: 0`, `staleTime: Infinity`, `refetchOnReconnect: false`. Chỉ render `<Editor key={id ?? "new"}>` khi đã có bài (nếu cần), categories và tags; đã render thì không tháo ra khi query tải lại lỗi (điều kiện theo `data`, không theo `isError`). 404: h1 "Article not found" và link "Back to articles". Lỗi khác: một `ErrorNotice`, "Try again" tải lại các query lỗi.
- `Editor`: h1 "New article" hoặc "Edit article". State: `fields` (đang gõ), `saved` (server trả gần nhất), `meta` (`AdminKnowledge | null`). `dirty = !sameFields(fields, saved)`.
- Label: "Title", "Slug", "Type", "Language", "Category", "Summary", "Content (Markdown)" (textarea, `spellCheck={false}`), "Source URL", "SEO title", "SEO description"; tag là checkbox trong `<fieldset>` legend "Tags"; category thụt theo `depth`. Ô nullable rỗng lưu `null`. Lỗi `ApiError.fields` hiện cạnh ô tương ứng.
- Bài mới: `slug = slugify(title)` cho tới khi người dùng tự sửa slug. Bài có sẵn: slug không tự đổi.
- Save: bài mới `POST /admin/knowledge` rồi `leave("/admin/knowledge/<id>", { replace: true })`; bài có sẵn `PATCH` với `{ updatedAt: meta.updatedAt, fields }`. Rời trang khi request đang chạy thì phản hồi không điều hướng nữa (dùng callback truyền vào `mutate()`).
- Mọi phản hồi ghi trả `AdminKnowledge` đi qua một hàm: cập nhật `meta` và `saved`; chỉ thay `fields` khi `fields` hiện tại vẫn giống bản đã gửi. Thành công hiện `role="status"` "Saved".
- Đang chạy: khóa nút hành động, bỏ qua lần gửi mới bằng ref đặt đồng bộ (`isPending` của TanStack Query cập nhật trễ). Nút "Save" khóa thêm khi có `meta` và không `dirty`. Ctrl/Cmd+S gọi Save, luôn `preventDefault`.

- [ ] **Step 1: Viết test thất bại `apps/web/test/editor.test.tsx`**

```tsx
import type { KnowledgeFields } from "@devspace/shared";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { article, deferred, fail, json, mockApi, offline } from "./api";
import { renderAt } from "./render";

const taxonomy = { "GET /categories": json([]), "GET /tags": json([]) };
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const type = (name: string, value: string) => fireEvent.change(box(name), { target: { value } });
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const openExisting = async (handlers = {}) => {
  const server = mockApi({ ...taxonomy, "GET /admin/knowledge/k1": json(article()), ...handlers });
  const router = renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
  return { server, router };
};
const unload = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe("tạo bài", () => {
  it("slug theo title tới khi tự sửa, ô trống gửi null, tạo xong chuyển trang không hỏi", async () => {
    const confirm = vi.spyOn(window, "confirm");
    const server = mockApi({ ...taxonomy, "POST /admin/knowledge": json(article(), 201), "GET /admin/knowledge/k1": json(article()) });
    const router = renderAt("/admin/knowledge/new");
    await screen.findByRole("heading", { level: 1, name: "New article" });
    type("Title", "Gỡ lỗi Đệ quy");
    expect(box("Slug").value).toBe("go-loi-de-quy");
    type("Slug", "mine");
    type("Title", "Other");
    expect(box("Slug").value).toBe("mine");
    type("Source URL", "x"); type("Source URL", "");
    fireEvent.click(button("Save"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/knowledge/k1"));
    expect(server.sent("POST /admin/knowledge")[0]!.body).toEqual({
      title: "Other", slug: "mine", summary: "", type: "note", contentMarkdown: "", language: null,
      categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null,
    });
    expect(confirm).not.toHaveBeenCalled();
  });
  it("rời trang khi đang tạo thì không bị kéo lại", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const slow = deferred();
    mockApi({ ...taxonomy, "POST /admin/knowledge": slow.handler });
    const router = renderAt("/admin/knowledge/new");
    await screen.findByRole("heading", { level: 1, name: "New article" });
    type("Title", "A");
    fireEvent.click(button("Save"));
    await act(() => router.navigate("/settings"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/settings"));
    await act(async () => slow.resolve(Response.json(article(), { status: 201 })));
    expect(router.state.location.pathname).toBe("/settings");
  });
});

describe("sửa bài", () => {
  it("đổi title không đổi slug; Save gửi phiên bản và lần sau dùng phiên bản mới", async () => {
    const { server } = await openExisting({
      "PATCH /admin/knowledge/k1": ({ body }: { body: unknown }) =>
        Response.json(article({ updatedAt: 200 }, (body as { fields: KnowledgeFields }).fields)),
    });
    expect(button("Save").disabled).toBe(true);
    type("Title", "New");
    expect(box("Slug").value).toBe("hello");
    fireEvent.click(button("Save"));
    await screen.findByText("Saved");
    expect(button("Save").disabled).toBe(true);
    type("Title", "Newer");
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    expect(server.sent("PATCH /admin/knowledge/k1").map((c) => (c.body as { updatedAt: number }).updatedAt)).toEqual([100, 200]);
  });
  it("lỗi theo ô gắn với input", async () => {
    await openExisting({ "PATCH /admin/knowledge/k1": fail(409, "slug_taken", { slug: "Slug is already in use" }) });
    type("Slug", "taken");
    fireEvent.click(button("Save"));
    await screen.findByText("Slug is already in use");
    expect(box("Slug").getAttribute("aria-invalid")).toBe("true");
    expect(box("Slug").value).toBe("taken");
  });
  it.each([
    ["mất mạng", offline], ["401", fail(401, "unauthorized")], ["409", fail(409, "conflict")],
    ["413", fail(413, "content_too_large")], ["500", fail(500, "internal")],
  ])("Save lỗi (%s): giữ chữ, gửi lại được", async (_name, handler) => {
    await openExisting({ "PATCH /admin/knowledge/k1": handler });
    type("Content (Markdown)", "typed text");
    fireEvent.click(button("Save"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(box("Content (Markdown)").value).toBe("typed text");
    expect(button("Save").disabled).toBe(false);
    expect(unload()).toBe(true);
  });
  it("gõ tiếp khi đang Save: không bị đè, vẫn chưa lưu", async () => {
    const slow = deferred();
    const { server } = await openExisting({ "PATCH /admin/knowledge/k1": slow.handler });
    type("Title", "Sent");
    fireEvent.click(button("Save"));
    type("Title", "Typed later");
    await act(async () => slow.resolve(Response.json(article({ updatedAt: 200 }, { title: "Sent" }))));
    await screen.findByText("Saved");
    expect(box("Title").value).toBe("Typed later");
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    expect(server.sent("PATCH /admin/knowledge/k1")[1]!.body).toMatchObject({ updatedAt: 200, fields: { title: "Typed later" } });
  });
  it.each([{ ctrlKey: true }, { metaKey: true }])("phím tắt %o lưu một lần", async (modifier) => {
    const slow = deferred();
    const { server } = await openExisting({ "PATCH /admin/knowledge/k1": slow.handler });
    type("Title", "New");
    expect(fireEvent.keyDown(window, { key: "s", ...modifier })).toBe(false);
    fireEvent.keyDown(window, { key: "s", ...modifier });
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(1));
    await act(async () => slow.resolve(Response.json(article({ updatedAt: 200 }, { title: "New" }))));
    expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(1);
  });
  it("cảnh báo khi rời trang chưa lưu", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { router } = await openExisting();
    expect(unload()).toBe(false);
    type("Title", "New");
    expect(unload()).toBe(true);
    await act(() => router.navigate("/settings"));
    expect(router.state.location.pathname).toBe("/admin/knowledge/k1");
    expect(box("Title").value).toBe("New");
    confirm.mockReturnValue(true);
    await act(() => router.navigate("/settings"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/settings"));
  });
});

describe("tải editor", () => {
  it("bài không tồn tại", async () => {
    mockApi({ ...taxonomy, "GET /admin/knowledge/zz": fail(404, "not_found") });
    renderAt("/admin/knowledge/zz");
    expect(await screen.findByRole("heading", { level: 1, name: "Article not found" })).toBeTruthy();
  });
  it.each(["GET /admin/knowledge/k1", "GET /tags", "GET /categories"])("%s lỗi: thử lại được", async (key) => {
    const ok = { ...taxonomy, "GET /admin/knowledge/k1": json(article()) };
    const server = mockApi({ ...ok, [key]: offline });
    renderAt("/admin/knowledge/k1");
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
    server.routes[key] = ok[key as keyof typeof ok];
    fireEvent.click(retry);
    expect(await screen.findByRole("textbox", { name: "Title" })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.**
- [ ] **Step 3: Viết `taxonomy.ts`, `fields.ts`, `useUnsavedWarning.ts`, `Editor.tsx`, `EditorPage.tsx`, thêm route.** `useBlocker` đọc cờ qua ref để `leave()` tắt được chặn ngay trước khi điều hướng.
- [ ] **Step 4: Chạy, thấy pass**: `npx vitest run apps/web`, `npm run typecheck`.
- [ ] **Step 5: Commit** `feat(web): add article editor with unsaved-change protection`

---

### Task 5: Editor — publish, unpublish, discard, delete, favorite, xung đột

**Files:**
- Modify: `apps/web/src/modules/admin/editor/Editor.tsx`
- Test: `apps/web/test/editorActions.test.tsx`

**Interfaces:** Consumes Task 4 (`Editor`, `useUnsavedWarning().leave`, hàm áp phản hồi ghi).

Chỉ hiện khi có `meta`:

| Nút | Hiện khi | Hành vi |
|---|---|---|
| "Publish" / "Publish changes" (khi đã publish) | luôn | `POST …/publish` `{ updatedAt, fields }`; status "Published". Khóa khi đã publish, không `hasDraft`, không `dirty` |
| "Unpublish" | `published` | khóa khi `dirty` (kèm chữ "Save before unpublishing."); `POST …/unpublish` `{ updatedAt }` |
| "Discard changes" | `hasDraft` | `confirm("Discard the saved draft and any unsaved changes? The published version stays.")`; `DELETE …/draft` `{ updatedAt }` |
| "Delete" | luôn | `confirm('Delete "<title đã lưu>" permanently?')`; `DELETE …/:id` `{ updatedAt }`; `leave("/admin/knowledge")` |
| "Favorite" (`aria-pressed`) | luôn | `PUT …/favorite`; chỉ lấy `isFavorite` từ phản hồi |

- Dòng trạng thái: "Draft" hoặc "Published", thêm "Unpublished changes" khi `hasDraft`.
- Lỗi `conflict`: dưới `ErrorNotice` thêm nút "Load latest version" → `confirm("Replace your text with the latest saved version?")` → `GET` lại, thay `fields`, `saved`, `meta`, xóa lỗi.
- Lỗi 400 có `fields.tagIds` hoặc `fields.categoryId` (khi Save, Create hoặc Publish): tải lại danh sách tương ứng; mục đang chọn không còn thì bỏ khỏi `fields` và báo "A selected tag no longer exists. It was removed; save again." (tương tự "The selected category no longer exists. It was removed; save again."). Không mục nào mất thì chỉ hiện lỗi của server.

- [ ] **Step 1: Viết test thất bại `apps/web/test/editorActions.test.tsx`**

```tsx
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { article, deferred, fail, json, mockApi, noContent, pageOf } from "./api";
import { renderAt } from "./render";

const published = article({ status: "published", hasDraft: true, publishedAt: 50, publishedSlug: "hello" });
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const type = (name: string, value: string) => fireEvent.change(box(name), { target: { value } });
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const queryButton = (name: string) => screen.queryByRole("button", { name });
const open = async (initial = article(), handlers = {}) => {
  const server = mockApi({
    "GET /categories": json([]), "GET /tags": json([]), "GET /admin/knowledge/k1": json(initial), ...handlers,
  });
  const router = renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
  return { server, router };
};
const version = (call: { body: unknown }) => (call.body as { updatedAt: number }).updatedAt;

describe("vòng đời", () => {
  it("bản nháp: có Publish, không có Unpublish và Discard", async () => {
    const { server } = await open(article(), {
      "POST /admin/knowledge/k1/publish": json(article({ status: "published", updatedAt: 200 })),
    });
    expect(queryButton("Unpublish")).toBeNull();
    expect(queryButton("Discard changes")).toBeNull();
    type("Title", "New");
    fireEvent.click(button("Publish"));
    await screen.findByRole("button", { name: "Publish changes" });
    expect(server.sent("POST /admin/knowledge/k1/publish")[0]!.body).toMatchObject({ updatedAt: 100, fields: { title: "New" } });
  });
  it("Unpublish khóa khi chưa lưu, gửi phiên bản khi đã lưu", async () => {
    const { server } = await open(published, { "POST /admin/knowledge/k1/unpublish": json(article({ updatedAt: 200 })) });
    type("Title", "New");
    expect(button("Unpublish").disabled).toBe(true);
    expect(screen.getByText("Save before unpublishing.")).toBeTruthy();
    type("Title", "Hello");
    fireEvent.click(button("Unpublish"));
    await screen.findByRole("button", { name: "Publish" });
    expect(server.sent("POST /admin/knowledge/k1/unpublish")[0]!.body).toEqual({ updatedAt: 100 });
  });
  it("Discard hỏi trước rồi thay bằng bản đã publish", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { server } = await open(published, {
      "DELETE /admin/knowledge/k1/draft": json(article({ status: "published", updatedAt: 90 }, { title: "Live" })),
    });
    type("Title", "Local");
    fireEvent.click(button("Discard changes"));
    expect(server.sent("DELETE /admin/knowledge/k1/draft")).toHaveLength(0);
    confirm.mockReturnValue(true);
    fireEvent.click(button("Discard changes"));
    await waitFor(() => expect(box("Title").value).toBe("Live"));
    expect(server.sent("DELETE /admin/knowledge/k1/draft")).toHaveLength(1);
    expect(queryButton("Discard changes")).toBeNull();
  });
  it("Delete hỏi một lần, kể cả khi chưa lưu", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const { server, router } = await open(article(), {
      "DELETE /admin/knowledge/k1": noContent, "GET /admin/knowledge": json(pageOf([])),
    });
    type("Title", "Local");
    fireEvent.click(button("Delete"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/knowledge"));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith('Delete "Hello" permanently?');
    expect(server.sent("DELETE /admin/knowledge/k1")[0]!.body).toEqual({ updatedAt: 100 });
  });
  it("favorite không đổi form và không nhận phiên bản mới", async () => {
    const { server } = await open(article(), {
      "PUT /admin/knowledge/k1/favorite": json(article({ isFavorite: true, updatedAt: 999 }, { title: "Other tab" })),
      "PATCH /admin/knowledge/k1": fail(409, "conflict"),
    });
    type("Title", "Local");
    fireEvent.click(button("Favorite"));
    await waitFor(() => expect(button("Favorite").getAttribute("aria-pressed")).toBe("true"));
    expect(box("Title").value).toBe("Local");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await screen.findByRole("alert");
    expect(version(server.sent("PATCH /admin/knowledge/k1")[0]!)).toBe(100);
  });
  it("đang chạy thì khóa mọi hành động", async () => {
    const slow = deferred();
    await open(published, { "POST /admin/knowledge/k1/publish": slow.handler });
    fireEvent.click(button("Publish changes"));
    await waitFor(() => expect(button("Publish changes").disabled).toBe(true));
    for (const name of ["Save", "Unpublish", "Discard changes", "Delete", "Favorite"]) expect(button(name).disabled).toBe(true);
  });
});

describe("dữ liệu đã đổi ở nơi khác", () => {
  it("xung đột: tải bản mới sau khi xác nhận, Save dùng phiên bản mới", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { server } = await open(article(), { "PATCH /admin/knowledge/k1": fail(409, "conflict") });
    type("Title", "Local");
    fireEvent.click(button("Save"));
    const load = await screen.findByRole("button", { name: "Load latest version" });
    server.routes["GET /admin/knowledge/k1"] = json(article({ updatedAt: 300 }, { title: "Remote" }));
    fireEvent.click(load);
    expect(box("Title").value).toBe("Local");
    confirm.mockReturnValue(true);
    fireEvent.click(load);
    await waitFor(() => expect(box("Title").value).toBe("Remote"));
    type("Title", "Again");
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    expect(version(server.sent("PATCH /admin/knowledge/k1")[1]!)).toBe(300);
  });
  it("tag đã bị xóa: bỏ chọn, báo, Save lại được", async () => {
    const tags = [{ id: "a", name: "Alpha", slug: "alpha" }, { id: "b", name: "Beta", slug: "beta" }];
    const { server } = await open(article({}, { tagIds: ["a", "b"] }), {
      "GET /tags": json(tags), "PATCH /admin/knowledge/k1": fail(400, "validation", { tagIds: "Unknown tag" }),
    });
    server.routes["GET /tags"] = json([tags[0]]);
    type("Title", "New");
    fireEvent.click(button("Save"));
    await screen.findByText("A selected tag no longer exists. It was removed; save again.");
    expect(screen.queryByRole("checkbox", { name: "Beta" })).toBeNull();
    await waitFor(() => expect(button("Save").disabled).toBe(false));
    fireEvent.click(button("Save"));
    await waitFor(() => expect(server.sent("PATCH /admin/knowledge/k1")).toHaveLength(2));
    expect(server.sent("PATCH /admin/knowledge/k1")[1]!.body).toMatchObject({ fields: { tagIds: ["a"], title: "New" } });
  });
  it("category đã bị xóa: bỏ chọn và báo", async () => {
    const category = { id: "c", name: "Cat", slug: "cat", parentId: null, description: "", icon: null, sortOrder: 0 };
    const { server } = await open(article({}, { categoryId: "c" }), {
      "GET /categories": json([category]),
      "PATCH /admin/knowledge/k1": fail(400, "validation", { categoryId: "Unknown category" }),
    });
    server.routes["GET /categories"] = json([]);
    type("Title", "New");
    fireEvent.click(button("Save"));
    await screen.findByText("The selected category no longer exists. It was removed; save again.");
    expect((screen.getByRole("combobox", { name: "Category" }) as HTMLSelectElement).value).toBe("");
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** **Step 3: Thêm hành động vào `Editor.tsx`** (tách `EditorActions.tsx` nếu file quá 250 dòng). **Step 4: Chạy, thấy pass.**
- [ ] **Step 5: Commit** `feat(web): add publish lifecycle and conflict handling to editor`

---

### Task 6: Trang category

**Files:**
- Create: `apps/web/src/modules/admin/CategoriesPage.tsx`
- Modify: `apps/web/src/routes.tsx`
- Test: `apps/web/test/categories.test.tsx`

**Interfaces:** Consumes `useCategories`, `categoryTree`, `api`, `Field`, `ErrorNotice`.

- h1 "Categories". Cây bằng `<ul>` lồng nhau; mỗi mục: tên, slug, mô tả, nút `aria-label` "Move <name> up", "Move <name> down", "Edit <name>", "Delete <name>". Rỗng: "No categories yet."
- Form (h2 "New category" / "Edit category"): "Name", "Slug", "Parent" ("None" + cây, bỏ chính nó và con cháu), "Description", "Icon". Nút "Create category" hoặc "Save category" + "Cancel".
- `PATCH` luôn gửi đủ `{ name, slug, parentId, description, icon }` (thiếu field nào server đặt về mặc định). Slug rỗng thì server tự tạo từ tên.
- Move đổi chỗ với anh em kề và gửi `PUT /admin/categories/reorder` với ID mọi anh em theo thứ tự mới; đầu/cuối khóa nút.
- Delete hỏi `confirm('Delete category "<name>"?')`. Lỗi ghi hiện `ErrorNotice` và lỗi theo ô, form giữ nguyên. Thành công thì làm mới `["taxonomy","categories"]`; tạo xong form trống. Đang chạy thì khóa nút.

- [ ] **Step 1: Viết test thất bại**

```tsx
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fail, json, mockApi, noContent } from "./api";
import { renderAt } from "./render";

const c = (id: string, name: string, parentId: string | null, sortOrder: number) =>
  ({ id, name, slug: id, parentId, description: `${name} docs`, icon: "box", sortOrder });
const all = [c("web", "Web", null, 0), c("react", "React", "web", 0), c("css", "CSS", "web", 1),
  c("hooks", "Hooks", "react", 0), c("ops", "Ops", null, 1)];
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const open = async (handlers = {}) => {
  const server = mockApi({ "GET /categories": json(all), ...handlers });
  renderAt("/admin/categories");
  await screen.findByRole("button", { name: "Edit Web" });
  return server;
};

describe("category", () => {
  it("hiện cây, khóa nút ở đầu và cuối, đọc không qua cache", async () => {
    const server = await open();
    const web = button("Edit Web").closest("li")!;
    expect(within(web).getByRole("button", { name: "Edit Hooks" })).toBeTruthy();
    expect(within(web).queryByRole("button", { name: "Edit Ops" })).toBeNull();
    expect(button("Move React up").disabled).toBe(true);
    expect(button("Move CSS down").disabled).toBe(true);
    expect(server.sent("GET /categories")[0]!.init?.cache).toBe("reload");
  });
  it("tạo mới gửi đủ field, tải lại và xóa form", async () => {
    const server = await open({ "POST /admin/categories": json(all[0], 201) });
    fireEvent.change(box("Name"), { target: { value: "Go" } });
    fireEvent.click(button("Create category"));
    await waitFor(() => expect(server.sent("GET /categories")).toHaveLength(2));
    expect(server.sent("POST /admin/categories")[0]!.body)
      .toEqual({ name: "Go", slug: "", parentId: null, description: "", icon: null });
    await waitFor(() => expect(box("Name").value).toBe(""));
  });
  it("sửa giữ mọi field, không cho chọn chính nó hay con cháu làm cha", async () => {
    const server = await open({ "PATCH /admin/categories/react": json(all[1]) });
    fireEvent.click(button("Edit React"));
    const parent = screen.getByRole("combobox", { name: "Parent" }) as HTMLSelectElement;
    expect([...parent.options].map((o) => o.value)).toEqual(["", "web", "css", "ops"]);
    fireEvent.change(box("Name"), { target: { value: "React 19" } });
    fireEvent.click(button("Save category"));
    await waitFor(() => expect(server.sent("PATCH /admin/categories/react")).toHaveLength(1));
    expect(server.sent("PATCH /admin/categories/react")[0]!.body)
      .toEqual({ name: "React 19", slug: "react", parentId: "web", description: "React docs", icon: "box" });
  });
  it("đổi thứ tự gửi ID anh em", async () => {
    const server = await open({ "PUT /admin/categories/reorder": noContent });
    fireEvent.click(button("Move React down"));
    await waitFor(() => expect(server.sent("PUT /admin/categories/reorder")).toHaveLength(1));
    expect(server.sent("PUT /admin/categories/reorder")[0]!.body).toEqual({ ids: ["css", "react"] });
  });
  it("xóa hỏi trước; đang dùng thì báo lỗi, mục còn nguyên", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const server = await open({ "DELETE /admin/categories/ops": fail(409, "category_in_use") });
    fireEvent.click(button("Delete Ops"));
    expect(server.sent("DELETE /admin/categories/ops")).toHaveLength(0);
    confirm.mockReturnValue(true);
    fireEvent.click(button("Delete Ops"));
    expect((await screen.findByRole("alert")).textContent).toContain("server: category_in_use");
    expect(button("Edit Ops")).toBeTruthy();
    expect(server.sent("DELETE /admin/categories/ops")).toHaveLength(1);
  });
  it("lỗi lưu giữ form và hiện lỗi theo ô", async () => {
    await open({ "POST /admin/categories": fail(409, "slug_taken", { slug: "Slug is already in use" }) });
    fireEvent.change(box("Name"), { target: { value: "Web" } });
    fireEvent.click(button("Create category"));
    await screen.findByText("Slug is already in use");
    expect(box("Name").value).toBe("Web");
    expect(box("Slug").getAttribute("aria-invalid")).toBe("true");
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** **Step 3: Viết trang** (form dùng `FormData`, `key` theo mục đang sửa). **Step 4: Chạy, thấy pass.**
- [ ] **Step 5: Commit** `feat(web): add category management page`

---

### Task 7: Trang tag

**Files:**
- Create: `apps/web/src/modules/admin/TagsPage.tsx`
- Modify: `apps/web/src/routes.tsx`
- Test: `apps/web/test/tags.test.tsx`

**Interfaces:** Consumes `useTags`, `api`, `Field`, `ErrorNotice`.

- h1 "Tags"; danh sách (tên, slug, nút "Edit <name>", "Delete <name>"); "No tags yet." khi rỗng.
- Form (h2 "New tag" / "Edit tag"): "Name", "Slug"; "Create tag" hoặc "Save tag" + "Cancel". Body `{ name, slug }`.
- Delete hỏi `confirm('Delete tag "<name>"? It will be removed from every article.')`. Lỗi, làm mới và khóa nút như trang category.

- [ ] **Step 1: Viết test thất bại**

```tsx
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fail, json, mockApi, noContent } from "./api";
import { renderAt } from "./render";

const tag = { id: "a", name: "Alpha", slug: "alpha" };
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const box = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const open = async (handlers = {}) => {
  const server = mockApi({ "GET /tags": json([tag]), ...handlers });
  renderAt("/admin/tags");
  await screen.findByRole("button", { name: "Edit Alpha" });
  return server;
};

describe("tag", () => {
  it("tạo mới, đọc không qua cache, tải lại", async () => {
    const server = await open({ "POST /admin/tags": json(tag, 201) });
    expect(server.sent("GET /tags")[0]!.init?.cache).toBe("reload");
    fireEvent.change(box("Name"), { target: { value: "Beta" } });
    fireEvent.click(button("Create tag"));
    await waitFor(() => expect(server.sent("GET /tags")).toHaveLength(2));
    expect(server.sent("POST /admin/tags")[0]!.body).toEqual({ name: "Beta", slug: "" });
  });
  it("đổi tên giữ slug", async () => {
    const server = await open({ "PATCH /admin/tags/a": json(tag) });
    fireEvent.click(button("Edit Alpha"));
    fireEvent.change(box("Name"), { target: { value: "A1" } });
    fireEvent.click(button("Save tag"));
    await waitFor(() => expect(server.sent("PATCH /admin/tags/a")).toHaveLength(1));
    expect(server.sent("PATCH /admin/tags/a")[0]!.body).toEqual({ name: "A1", slug: "alpha" });
  });
  it("xóa hỏi trước", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const server = await open({ "DELETE /admin/tags/a": noContent });
    fireEvent.click(button("Delete Alpha"));
    expect(server.sent("DELETE /admin/tags/a")).toHaveLength(0);
    confirm.mockReturnValue(true);
    fireEvent.click(button("Delete Alpha"));
    await waitFor(() => expect(server.sent("GET /tags")).toHaveLength(2));
    expect(server.sent("DELETE /admin/tags/a")).toHaveLength(1);
    expect(confirm).toHaveBeenLastCalledWith('Delete tag "Alpha"? It will be removed from every article.');
  });
  it("lỗi giữ form", async () => {
    await open({ "POST /admin/tags": fail(409, "slug_taken", { slug: "Slug is already in use" }) });
    fireEvent.change(box("Name"), { target: { value: "Alpha" } });
    fireEvent.click(button("Create tag"));
    await screen.findByText("Slug is already in use");
    expect(box("Name").value).toBe("Alpha");
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** **Step 3: Viết trang.** **Step 4: Chạy, thấy pass.**
- [ ] **Step 5: Commit** `feat(web): add tag management page`

---

### Task 8: README và kiểm tra trên trình duyệt

**Files:** Modify: `README.md`

- [ ] **Step 1: README**: giai đoạn 4b/8; owner quản lý bài, category, tag tại `/admin`; trang đọc ở 4c; editor là textarea, chưa có preview.
- [ ] **Step 2: Toàn bộ kiểm tra**: `npm run lint`, `npm run typecheck`, `npm test` — PASS. Ghi kích thước gzip của chunk đầu trong output build (phải dưới 250 KB) và xác nhận trang admin nằm ở chunk riêng.
- [ ] **Step 3: Chạy thật trên D1 tạm** (thư mục `$STATE` trong scratchpad, không đụng dữ liệu local):

```bash
cd apps/worker
npx wrangler d1 migrations apply devspace --local --persist-to "$STATE"
npx wrangler d1 execute devspace --local --persist-to "$STATE" --command "INSERT INTO sessions (token_hash, expires_at, created_at) VALUES ('<sha256 hex của token test>', <now + 1 giờ, ms>, <now>)"
npx wrangler dev --port 8787 --persist-to "$STATE"
```

Trong trình duyệt tại `http://localhost:8787`: đặt `document.cookie = "__Host-session=<token test>; Path=/; Secure"` rồi đi hết: tạo category, tag, bài; Save; Publish; sửa và Save; Discard; favorite; Unpublish; Delete; sửa cùng bài ở hai tab để thấy 409; rời trang chưa lưu; bề rộng 360 px; theme tối. Console không có lỗi CSP.
Nếu request ghi trả 403 thì `APP_ORIGIN` local khác cổng 8787: dừng và báo, không đọc `.dev.vars`.

- [ ] **Step 4: Dừng server, commit** `docs: describe admin pages`
