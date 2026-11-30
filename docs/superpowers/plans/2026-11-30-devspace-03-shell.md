# DevSpace Documentation Shell Implementation Plan (giai đoạn 3/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Toolchain chạy trên Node 24; web app có layout kiểu documentation, điều hướng desktop và mobile, breadcrumb, theme Light/Dark/System, trạng thái đăng nhập; mọi trang HTML có CSP.

**Architecture:** `apps/web` dùng React Router (data mode) với một route gốc `AppLayout`; mỗi module giữ trang của mình ở `src/modules/<tên>/`. Theme nằm trọn trong `public/theme.js` (chạy trước khi React tải, không inline vì CSP). Worker gắn CSP cho response HTML lấy từ assets.

**Tech Stack:** Node 24, npm 11, Wrangler 4.169, `@cloudflare/vitest-plugin` 1.10, Vitest 4.1, React 19.3, React Router 8.5, Tailwind CSS 4.3, Vite 8.4, jsdom 31, Testing Library.

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§8 CSP, §12, §14, §17); [docs/FRD.md](../../FRD.md) §3

## Global Constraints

- Node `>=24.15`, npm 11. `typescript` giữ `~6.0.3`, `vitest` giữ `~4.1.0`.
- Thay đổi dependency duy nhất được phép: `wrangler@^4.169.1`, `@cloudflare/vitest-plugin@^1.10.1` (thay `@cloudflare/vitest-pool-workers`), `@types/node@^24`; web thêm `react-router@^8.5.3`, `tailwindcss@^4.3.5`, `@tailwindcss/vite@^4.3.5` và dev `jsdom@^31`, `@testing-library/react@^16.3.3`, `@testing-library/dom@^10.4.2`.
- `apps/web` chỉ phụ thuộc `shared`.
- CSP cho mọi trang HTML, đúng nguyên văn: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'`.
- Không inline script. Không analytics, script hay font bên thứ ba.
- Giao diện tiếng Anh. Rộng từ 360 px. Dùng được bằng bàn phím, tương phản đạt WCAG AA.
- JavaScript tải ban đầu dưới 250 KB gzip.
- Phong cách: tối giản, nội dung trước, bảng màu neutral, viền và nền nhẹ, ít card.
- `.dev.vars` không được commit.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. `localStorage` bị chặn (ném lỗi) hoặc chứa giá trị theme lạ: trang vẫn hiện, theo theme hệ thống. Test ở Task 4.
2. Hệ thống đổi theme khi trang đang mở: đang chọn System thì đổi theo, đã chọn Light hoặc Dark thì giữ nguyên. Test ở Task 4.
3. Drawer mobile đang mở mà bấm link, hoặc cửa sổ rộng ra cỡ desktop: drawer phải đóng, không để dialog modal che trang. Test ở Task 5.
4. `/auth/me` lỗi (mất mạng, 500, trả HTML): trang public vẫn dùng được, không có link Admin, `/admin` hiện nút thử lại chứ không mời đăng nhập. Test ở Task 6.
5. Logout thất bại: giao diện vẫn báo đang đăng nhập và hiện lỗi, không giả vờ đã thoát. Test ở Task 6.

## Quyết định của plan (cần duyệt)

| Quyết định | Lý do |
|---|---|
| Nâng Node 24 và đổi sang `@cloudflare/vitest-plugin` ở Task 1 | Chủ dự án đã chọn; gói `vitest-pool-workers` bị đổi tên và ngừng cập nhật |
| Chưa thêm TanStack Query | Giai đoạn này chỉ có một request (`/auth/me`); thêm ở giai đoạn 4 cùng API dữ liệu |
| Chưa thêm shadcn/ui và icon | Chưa có form hay dialog phức tạp; drawer dùng `<dialog>` có sẵn của trình duyệt |
| Chưa có route `/knowledge/:slug`, `/tools/:slug`, sidebar con (Categories, Tags, JSON...), Search, TOC phải | Chưa có dữ liệu hay tool; thêm cùng nội dung ở giai đoạn 4–7 |
| CSP giữ đúng chuỗi của spec, không thêm `frame-ancestors`, `base-uri` | Spec liệt kê chính xác; `default-src` không che hai directive này, muốn thêm thì sửa spec |
| Callback đăng nhập lỗi vẫn trả JSON | Spec yêu cầu 403; trang lỗi thân thiện để sau |

## Điều kiện trước khi chạy

- `main` đã có giai đoạn 2, `npm test` pass (111 test).
- `node -v` ra `v24.15` trở lên.
- Chạy trong worktree thì copy `apps/worker/.dev.vars` sang worktree trước bước kiểm tra tay. Trước khi xóa worktree phải gỡ junction trong `node_modules` còn sót.

## Cấu trúc file

| File | Trách nhiệm |
|---|---|
| `apps/worker/src/http/security.ts` | Thêm `withCsp` |
| `apps/web/public/theme.js` | Đọc, lưu, áp theme; API `window.devspaceTheme` |
| `apps/web/src/theme.d.ts` | Kiểu của `window.devspaceTheme` |
| `apps/web/src/routes.tsx` | Cây route |
| `apps/web/src/main.tsx` | Tạo browser router, import CSS |
| `apps/web/src/styles.css` | Tailwind và biến thể `dark` |
| `apps/web/src/layout/{AppLayout,NavLinks,Breadcrumbs,MobileNav,RouteError}.tsx` | Khung trang |
| `apps/web/src/pages/{HomePage,NotFoundPage,PlaceholderPage}.tsx` | Trang chung |
| `apps/web/src/modules/settings/SettingsPage.tsx` | Chọn theme |
| `apps/web/src/modules/auth/AuthProvider.tsx` | Trạng thái đăng nhập |
| `apps/web/src/modules/admin/AdminPage.tsx` | Đăng nhập, đăng xuất |
| `apps/web/test/*` | Setup, helper và test của web |

---

### Task 1: Nâng toolchain lên Node 24

**Files:**
- Create: `.nvmrc`
- Modify: `package.json`, `package-lock.json`, `apps/worker/package.json`, `apps/worker/vitest.config.ts`, `apps/worker/tsconfig.json`, `.github/workflows/ci.yml`, `README.md`, `docs/superpowers/specs/2026-11-30-devspace-design.md`

**Interfaces:**
- Produces: `cloudflareTest`, `readD1Migrations` import từ `@cloudflare/vitest-plugin`. Mọi test hiện có giữ nguyên.

Task này không thêm hành vi: 111 test hiện có là bài kiểm tra.

- [ ] **Step 1: Đổi dependency**

```bash
npm uninstall @cloudflare/vitest-pool-workers -w @devspace/worker
npm install -D wrangler@^4.169.1 @cloudflare/vitest-plugin@^1.10.1 -w @devspace/worker
npm install -D @types/node@^24
```

Expected: không có `EBADENGINE`. `vitest` vẫn ở 4.1.

- [ ] **Step 2: Đổi cấu hình**

- `vitest.config.ts` (worker): import `cloudflareTest`, `readD1Migrations` từ `@cloudflare/vitest-plugin` (gói này không có subpath `/config`).
- `tsconfig.json` (worker): `types: ["@cloudflare/vitest-plugin/types"]`.
- Root `package.json`: `engines.node: ">=24.15"`.
- `.nvmrc`: `24`.
- `ci.yml`: `node-version: 24`.
- `README.md`: yêu cầu thành Node `>=24.15` và npm 11; xóa đoạn nói về Node 20 đã hết hỗ trợ và phiên bản bị ghim.
- Spec §5: "chạy trên Node 20" thành "chạy trên Node 24". Không sửa các plan cũ.
- Giữ `compatibility_date`.

- [ ] **Step 3: Kiểm tra trên bản cài sạch**

Run: `npm ci; npm run typecheck; npm run lint; npm test`
Expected: không lỗi, 111 test pass.

Nếu `vi.spyOn(globalThis, "fetch")` trong `oauth.test.ts` không còn chặn được request của Worker (test gọi ra GitHub thật hoặc spy không được gọi), dừng và báo chủ dự án: hướng thay thế `@msw/cloudflare` là dependency mới.

- [ ] **Step 4: Kiểm tra Worker thật ở local**

Run: `npm run db:migrate:local -w @devspace/worker`, rồi `npm run dev:worker` ở chế độ nền, gọi `curl.exe http://localhost:8787/api/v1/auth/me`.
Expected: migration apply được; trả `{"authenticated":false}`. Dừng tiến trình.

Run: `npm audit`
Expected: ghi lại số lỗ hổng còn lại vào báo cáo của task; không chạy `npm audit fix --force`.

- [ ] **Step 5: Commit**

```bash
git add .nvmrc package.json package-lock.json apps/worker .github/workflows/ci.yml README.md docs/superpowers/specs
git commit -m "chore: move toolchain to Node 24 and the Cloudflare Vitest plugin"
```

---

### Task 2: CSP cho trang HTML

**Files:**
- Modify: `apps/worker/src/http/security.ts`, `apps/worker/src/index.ts`
- Test: `apps/worker/test/csp.test.ts`

**Interfaces:**
- Consumes: `call` từ `test/helpers.ts`.
- Produces: `withCsp(response: Response): Response`: response có `content-type` chứa `text/html` thì trả bản sao thêm header `Content-Security-Policy`; còn lại trả nguyên.

- [ ] **Step 1: Viết test thất bại**

```ts
import { describe, expect, it } from "vitest";
import { call } from "./helpers";

const POLICY = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'";
const serve = (path: string, type: string, status = 200) => {
  const ASSETS = {
    // fetch() responses have immutable headers, like the real assets binding.
    fetch: async () => new Response("body", { status, headers: { "content-type": type, etag: "abc" } }),
  } as unknown as Fetcher;
  return call(path, {}, { ASSETS });
};

describe("CSP", () => {
  it.each([["/", 200], ["/knowledge", 200], ["/missing", 404]])("gắn cho HTML ở %s, giữ nguyên phần còn lại", async (path, status) => {
    const res = await serve(path, "text/html; charset=utf-8", status);
    expect(res.headers.get("content-security-policy")).toBe(POLICY);
    expect(res.status).toBe(status);
    expect(res.headers.get("etag")).toBe("abc");
    expect(await res.text()).toBe("body");
  });
  it.each(["text/javascript", "image/svg+xml", "application/json"])("không gắn cho %s", async (type) => {
    expect((await serve("/theme.js", type)).headers.get("content-security-policy")).toBeNull();
  });
  it("304 không có content-type thì đi qua nguyên vẹn", async () => {
    const ASSETS = { fetch: async () => new Response(null, { status: 304 }) } as unknown as Fetcher;
    expect((await call("/", {}, { ASSETS })).status).toBe(304);
  });
  it("API không bị gắn", async () => {
    expect((await call("/api/v1/nope")).headers.get("content-security-policy")).toBeNull();
  });
});
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `npm run build; npx vitest run apps/worker/test/csp.test.ts`
Expected: ba case HTML FAIL (header null), các case khác PASS.

- [ ] **Step 3: Cài đặt**

`withCsp` trong `security.ts`; trong `index.ts` route `*` trở thành `withCsp(await c.env.ASSETS.fetch(c.req.raw))`.

- [ ] **Step 4: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 5: Commit**

```bash
git add apps/worker
git commit -m "feat(worker): send a content security policy with HTML pages"
```

---

### Task 3: Router, layout và breadcrumb

**Files:**
- Create: `apps/web/src/{routes.tsx,styles.css}`, `apps/web/src/layout/{AppLayout,NavLinks,Breadcrumbs,RouteError}.tsx`, `apps/web/src/pages/{HomePage,NotFoundPage,PlaceholderPage}.tsx`
- Modify: `apps/web/{package.json,tsconfig.json,vite.config.ts}`, `apps/web/src/main.tsx`, `package-lock.json`
- Delete: `apps/web/src/{App.tsx,App.test.tsx}`
- Test: `apps/web/test/{setup.ts,render.tsx,routes.test.tsx}`

**Interfaces:**
- Produces:
  - `routes: RouteObject[]`: phần tử đầu là route gốc (`path: "/"`, `Component: AppLayout`, `ErrorBoundary: RouteError`); trang là `children`
  - `interface RouteHandle { title: string }` đặt ở `handle` của mỗi trang con, trừ trang chủ
  - `NavLinks({ onNavigate }: { onNavigate?: () => void })`: `<nav aria-label="Main">`
  - Test: `renderAt(path: string)` trả router
- Trang và tiêu đề: `/` "DevSpace"; `/knowledge` "Knowledge"; `/favorites` "Favorites"; `/tools` "Developer Tools"; `/settings` "Settings"; `/admin` "Admin"; còn lại "Page not found".

- [ ] **Step 1: Cấu hình**

```bash
npm install react-router@^8.5.3 tailwindcss@^4.3.5 @tailwindcss/vite@^4.3.5 -w @devspace/web
npm install -D jsdom@^31 @testing-library/react@^16.3.3 @testing-library/dom@^10.4.2 -w @devspace/web
```

`vite.config.ts`: thêm `/// <reference types="vitest/config" />`, plugin `tailwindcss()`, `test: { environment: "jsdom", setupFiles: ["./test/setup.ts"] }`. `tsconfig.json`: include thêm `test`.

- [ ] **Step 2: Viết test thất bại**

`test/setup.ts`:

```ts
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

window.scrollTo = () => {};
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
```

`test/render.tsx`:

```tsx
import { render } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { routes } from "../src/routes";

export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
```

`test/routes.test.tsx`:

```tsx
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, it, vi } from "vitest";
import { routes } from "../src/routes";
import { renderAt } from "./render";

const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });
const mainNav = () => within(screen.getByRole("navigation", { name: "Main" }));

describe("trang", () => {
  it.each([
    ["/", "DevSpace", "DevSpace"],
    ["/knowledge", "Knowledge", "Knowledge · DevSpace"],
    ["/favorites", "Favorites", "Favorites · DevSpace"],
    ["/tools", "Developer Tools", "Developer Tools · DevSpace"],
    ["/settings", "Settings", "Settings · DevSpace"],
    ["/admin", "Admin", "Admin · DevSpace"],
  ])("%s có heading và title", async (path, heading, title) => {
    renderAt(path);
    expect(await h1(heading)).toBeTruthy();
    expect(document.title).toBe(title);
  });
  it.each(["/nope", "/knowledge/abc", "/tools/json"])("%s là trang không tìm thấy", async (path) => {
    renderAt(path);
    expect(await h1("Page not found")).toBeTruthy();
    expect(document.title).toBe("Page not found · DevSpace");
    expect(screen.getByRole("link", { name: "Back to home" }).getAttribute("href")).toBe("/");
  });
  it("lỗi khi render hiện trang lỗi có nút tải lại", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const Boom = (): never => { throw new Error("boom"); };
    const router = createMemoryRouter([{ ...routes[0]!, children: [{ index: true, Component: Boom }] }] as typeof routes);
    render(<RouterProvider router={router} />);
    expect(await h1("Something went wrong")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
    expect(screen.queryByText("boom")).toBeNull();
  });
});

describe("điều hướng", () => {
  it("sidebar có đủ link, chưa có Admin, đánh dấu trang hiện tại", async () => {
    renderAt("/knowledge");
    await h1("Knowledge");
    expect(mainNav().getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Home", "/"], ["Knowledge", "/knowledge"], ["Favorites", "/favorites"],
      ["Developer Tools", "/tools"], ["Settings", "/settings"],
    ]);
    const current = mainNav().getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "page");
    expect(current.map((a) => a.textContent)).toEqual(["Knowledge"]);
  });
  it("bấm link chuyển trang", async () => {
    const router = renderAt("/");
    await h1("DevSpace");
    fireEvent.click(mainNav().getByRole("link", { name: "Developer Tools" }));
    expect(await h1("Developer Tools")).toBeTruthy();
    expect(router.state.location.pathname).toBe("/tools");
  });
  it("breadcrumb dẫn về Home, không hiện ở trang chủ", async () => {
    renderAt("/knowledge");
    await h1("Knowledge");
    const crumbs = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    expect(crumbs.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/");
    expect(crumbs.getByText("Knowledge").getAttribute("aria-current")).toBe("page");
  });
  it("trang chủ không có breadcrumb", async () => {
    renderAt("/");
    await h1("DevSpace");
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull();
  });
  it("có skip link tới nội dung", async () => {
    renderAt("/");
    await h1("DevSpace");
    expect(screen.getByRole("link", { name: "Skip to content" }).getAttribute("href")).toBe("#content");
    expect(screen.getByRole("main").id).toBe("content");
  });
});
```

- [ ] **Step 3: Chạy để thấy fail**

Run: `npx vitest run apps/web`
Expected: FAIL, không tìm thấy module `../src/routes`.

- [ ] **Step 4: Cài đặt**

- `styles.css`: `@import "tailwindcss";` và `@custom-variant dark (&:where(.dark, .dark *));`. Màu nền, chữ đặt ở `body` cho cả hai theme, dùng thang `neutral`.
- `AppLayout`: skip link (ẩn tới khi focus); header có brand "DevSpace" link về `/`; `<aside>` chứa `NavLinks`, ẩn dưới `md`; `<main id="content">` gồm `Breadcrumbs` và `<Outlet />`, bề rộng đọc tối đa khoảng `max-w-3xl`; `<ScrollRestoration />`. Đặt `document.title` từ `handle.title` của match cuối (`useMatches`): `"<title> · DevSpace"`, không có thì `"DevSpace"`.
- `NavLinks`: `NavLink` của react-router (`end` cho Home), gọi `onNavigate` khi bấm.
- `PlaceholderPage({ title, message })` dùng cho Knowledge ("No articles yet."), Favorites ("No favorites yet."), Developer Tools ("No tools yet."), và tạm cho Settings, Admin (Task 4 và 6 thay).
- `HomePage`: heading "DevSpace", dòng "A developer knowledge library and browser tools."
- Route `*` là `NotFoundPage` với `handle.title` "Page not found".
- `RouteError`: heading "Something went wrong", nút "Reload" gọi `location.reload()`, không in chi tiết lỗi.
- `main.tsx`: import `styles.css`, `createBrowserRouter(routes)`, `RouterProvider` từ `react-router/dom`.

- [ ] **Step 5: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 6: Commit**

```bash
git add apps/web package-lock.json
git commit -m "feat(web): add documentation layout, navigation and breadcrumbs"
```

---

### Task 4: Theme và trang Settings

**Files:**
- Create: `apps/web/public/theme.js`, `apps/web/src/theme.d.ts`, `apps/web/src/modules/settings/SettingsPage.tsx`, `apps/web/test/{matchMedia.ts,themeScript.ts}`
- Modify: `apps/web/index.html`, `apps/web/src/routes.tsx`, `apps/web/test/setup.ts`, `eslint.config.js`
- Test: `apps/web/test/theme.test.tsx`

**Interfaces:**
- Produces:
  - `window.devspaceTheme: { get(): Theme; set(theme: Theme): void }`, `type Theme = "light" | "dark" | "system"` (khai báo trong `theme.d.ts`)
  - Khóa `localStorage`: `devspace.theme`
  - Theme tối = class `dark` và `color-scheme: dark` trên `<html>`
  - Test: `setMedia(query: string, matches: boolean)`, `installMatchMedia()`, `loadThemeScript()`

- [ ] **Step 1: Viết test thất bại**

`test/matchMedia.ts`:

```ts
const state = new Map<string, boolean>();
const listeners = new Map<string, Set<() => void>>();

export function installMatchMedia() {
  state.clear();
  listeners.clear();
  window.matchMedia = (query: string) => {
    const set = listeners.get(query) ?? new Set<() => void>();
    listeners.set(query, set);
    return {
      media: query,
      get matches() { return state.get(query) ?? false; },
      addEventListener: (_: string, fn: () => void) => { set.add(fn); },
      removeEventListener: (_: string, fn: () => void) => { set.delete(fn); },
    } as unknown as MediaQueryList;
  };
}

export function setMedia(query: string, matches: boolean) {
  state.set(query, matches);
  listeners.get(query)?.forEach((fn) => fn());
}
```

`test/themeScript.ts`:

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(__dirname, "../public/theme.js"), "utf8");
// Runs the real file the browser loads.
export const loadThemeScript = () => { new Function(source)(); };
```

Thêm vào `test/setup.ts`:

```ts
beforeEach(() => {
  installMatchMedia();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  loadThemeScript();
});
```

`test/theme.test.tsx`:

```tsx
import { act, fireEvent, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { setMedia } from "./matchMedia";
import { renderAt } from "./render";
import { loadThemeScript } from "./themeScript";

const DARK = "(prefers-color-scheme: dark)";
const isDark = () => document.documentElement.classList.contains("dark");

describe("theme.js", () => {
  it.each([
    [null, false, false], [null, true, true], ["light", true, false],
    ["dark", false, true], ["system", true, true], ["purple", true, true],
  ])("lưu %s, hệ thống tối %s: tối = %s", (stored, systemDark, expected) => {
    if (stored) localStorage.setItem("devspace.theme", stored);
    setMedia(DARK, systemDark);
    loadThemeScript();
    expect(isDark()).toBe(expected);
    expect(document.documentElement.style.colorScheme).toBe(expected ? "dark" : "light");
  });
  it("giá trị lạ được đọc là system", () => {
    localStorage.setItem("devspace.theme", "purple");
    loadThemeScript();
    expect(window.devspaceTheme.get()).toBe("system");
  });
  it("System đổi theo hệ thống", () => {
    setMedia(DARK, true);
    expect(isDark()).toBe(true);
    setMedia(DARK, false);
    expect(isDark()).toBe(false);
  });
  it("chọn Light thì hệ thống đổi cũng giữ nguyên", () => {
    window.devspaceTheme.set("light");
    setMedia(DARK, true);
    expect(isDark()).toBe(false);
  });
  it("set lưu lại và áp ngay", () => {
    window.devspaceTheme.set("dark");
    expect(localStorage.getItem("devspace.theme")).toBe("dark");
    expect(isDark()).toBe(true);
  });
  it("localStorage bị chặn vẫn chạy", () => {
    for (const method of ["getItem", "setItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error("blocked"); });
    }
    setMedia(DARK, true);
    loadThemeScript();
    expect(isDark()).toBe(true);
    window.devspaceTheme.set("light");
    expect(isDark()).toBe(false);
    expect(window.devspaceTheme.get()).toBe("light");
  });
  it("index.html tải theme.js trước app, không có inline script", () => {
    const html = readFileSync(resolve(__dirname, "../index.html"), "utf8");
    const scripts = [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("script")];
    expect(scripts.map((s) => [s.getAttribute("src"), s.textContent?.trim(), s.parentElement?.tagName])[0])
      .toEqual(["/theme.js", "", "HEAD"]);
    expect(scripts.every((s) => s.hasAttribute("src"))).toBe(true);
    expect(scripts[0]!.hasAttribute("defer") || scripts[0]!.hasAttribute("async") || scripts[0]!.type === "module").toBe(false);
  });
});

describe("Settings", () => {
  const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;
  it("chọn theme áp ngay và còn sau khi mở lại", async () => {
    const router = renderAt("/settings");
    await screen.findByRole("group", { name: "Theme" });
    expect(radio("System").checked).toBe(true);
    fireEvent.click(radio("Dark"));
    expect(radio("Dark").checked).toBe(true);
    expect(isDark()).toBe(true);
    await act(() => router.navigate("/"));
    await act(() => router.navigate("/settings"));
    expect(radio("Dark").checked).toBe(true);
    expect(radio("Light").checked).toBe(false);
  });
});
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `npx vitest run apps/web`
Expected: FAIL, không đọc được `public/theme.js`.

- [ ] **Step 3: Cài đặt**

- `theme.js`: script thường (không module), bọc trong hàm tự gọi. Giữ theme hiện tại trong biến, đọc và ghi `localStorage` trong `try`; áp ngay khi tải; nghe `change` của `matchMedia("(prefers-color-scheme: dark)")`; gán `window.devspaceTheme`.
- `index.html`: `<script src="/theme.js"></script>` trong `<head>`.
- `SettingsPage`: heading "Settings", `<fieldset>` với `<legend>Theme</legend>`, ba radio "Light", "Dark", "System".
- `eslint.config.js`: block cho `apps/web/public/**/*.js` với `sourceType: "script"` và globals `window`, `document`, `localStorage`, `matchMedia` là `readonly`.

- [ ] **Step 4: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, không lỗi (Vite có thể cảnh báo `theme.js` không được bundle: đúng ý đồ).

- [ ] **Step 5: Commit**

```bash
git add apps/web eslint.config.js
git commit -m "feat(web): add light, dark and system themes"
```

---

### Task 5: Điều hướng trên mobile

**Files:**
- Create: `apps/web/src/layout/MobileNav.tsx`
- Modify: `apps/web/src/layout/AppLayout.tsx`, `apps/web/test/setup.ts`
- Test: `apps/web/test/mobileNav.test.tsx`

**Interfaces:**
- Consumes: `NavLinks({ onNavigate })`, `setMedia`, `renderAt`.
- Produces: `MobileNav()`: nút mở (chỉ hiện dưới `md`) và `<dialog aria-label="Navigation">` chỉ được mount khi đang mở.

- [ ] **Step 1: Viết test thất bại**

Thêm vào `test/setup.ts` (jsdom chưa cài hai method này):

```ts
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
```

`test/mobileNav.test.tsx`:

```tsx
import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { setMedia } from "./matchMedia";
import { renderAt } from "./render";

const opener = () => screen.getByRole("button", { name: "Open navigation" });
const drawer = () => screen.queryByRole("dialog", { name: "Navigation" });
const open = async () => {
  const router = renderAt("/");
  await screen.findByRole("heading", { level: 1 });
  fireEvent.click(opener());
  return router;
};

it("mở bằng showModal, có đủ link", async () => {
  const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
  renderAt("/");
  await screen.findByRole("heading", { level: 1 });
  expect(drawer()).toBeNull();
  expect(opener().getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(opener());
  expect(showModal).toHaveBeenCalledTimes(1);
  expect(opener().getAttribute("aria-expanded")).toBe("true");
  expect(within(drawer()!).getAllByRole("link")).toHaveLength(5);
});
it("bấm link thì chuyển trang và đóng", async () => {
  const router = await open();
  await act(async () => { fireEvent.click(within(drawer()!).getByRole("link", { name: "Knowledge" })); });
  expect(router.state.location.pathname).toBe("/knowledge");
  expect(drawer()).toBeNull();
});
it("bấm link của trang đang xem cũng đóng", async () => {
  await open();
  fireEvent.click(within(drawer()!).getByRole("link", { name: "Home" }));
  expect(drawer()).toBeNull();
});
it("nút đóng", async () => {
  await open();
  fireEvent.click(within(drawer()!).getByRole("button", { name: "Close navigation" }));
  expect(drawer()).toBeNull();
});
it("đóng bằng Escape (sự kiện close của dialog) rồi mở lại được", async () => {
  await open();
  fireEvent(drawer()!, new Event("close"));
  expect(drawer()).toBeNull();
  fireEvent.click(opener());
  expect(drawer()).not.toBeNull();
});
it("rộng ra cỡ desktop thì đóng", async () => {
  await open();
  act(() => { setMedia("(min-width: 48rem)", true); });
  expect(drawer()).toBeNull();
});
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `npx vitest run apps/web/test/mobileNav.test.tsx`
Expected: FAIL, không có nút "Open navigation".

- [ ] **Step 3: Cài đặt `MobileNav`**

Một state `open`. Dialog: ref gọi `showModal()` khi mount, `onClose` đặt `open` false, nút "Close navigation", `NavLinks onNavigate` đóng. Khi đang mở, nghe `matchMedia("(min-width: 48rem)")` (cùng mốc với `md` của Tailwind) và đóng khi khớp. Đặt trong header của `AppLayout`.

- [ ] **Step 4: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(web): add mobile navigation drawer"
```

---

### Task 6: Trạng thái đăng nhập, trang Admin, kiểm tra trên trình duyệt

**Files:**
- Create: `apps/web/src/modules/auth/AuthProvider.tsx`, `apps/web/src/modules/admin/AdminPage.tsx`
- Modify: `apps/web/src/layout/{AppLayout,NavLinks}.tsx`, `apps/web/src/routes.tsx`, `apps/web/test/setup.ts`, `README.md`
- Test: `apps/web/test/auth.test.tsx`

**Interfaces:**
- Consumes: `GET /api/v1/auth/me` (`{ authenticated: boolean }`), `POST /api/v1/auth/logout` (204), `GET /api/v1/auth/github`.
- Produces:
  - `type AuthStatus = "loading" | "signedIn" | "signedOut" | "error"`
  - `AuthProvider({ children })`, đặt trong `AppLayout`
  - `useAuth(): { status: AuthStatus; retry(): void; signOut(): Promise<boolean> }` (`false` khi thất bại, status giữ nguyên)

- [ ] **Step 1: Viết test thất bại**

Thêm vào `beforeEach` của `test/setup.ts`, để các test khác coi như chưa đăng nhập:

```ts
vi.stubGlobal("fetch", vi.fn(async () => Response.json({ authenticated: false })));
```

`test/auth.test.tsx`:

```tsx
import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderAt } from "./render";

type Reply = () => Promise<Response>;
const signedIn: Reply = async () => Response.json({ authenticated: true });
const signedOut: Reply = async () => Response.json({ authenticated: false });
const loggedOut: Reply = async () => new Response(null, { status: 204 });
const offline: Reply = async () => { throw new TypeError("offline"); };
const api = (me: Reply, logout: Reply = loggedOut) => {
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void init;
    return String(input).endsWith("/logout") ? logout() : me();
  });
  vi.stubGlobal("fetch", mock);
  return mock;
};
const adminLink = () => within(screen.getByRole("navigation", { name: "Main" })).queryByRole("link", { name: "Admin" });
const signInLink = () => screen.queryByRole("link", { name: "Sign in with GitHub" });

describe("đăng nhập", () => {
  it("chưa đăng nhập: có link GitHub, không có link Admin", async () => {
    api(signedOut);
    renderAt("/admin");
    const link = await screen.findByRole("link", { name: "Sign in with GitHub" });
    expect(link.getAttribute("href")).toBe("/api/v1/auth/github");
    expect(adminLink()).toBeNull();
  });
  it("đã đăng nhập: có link Admin, đăng xuất được", async () => {
    const fetchMock = api(signedIn);
    renderAt("/admin");
    await screen.findByText("You are signed in.");
    expect(adminLink()?.getAttribute("href")).toBe("/admin");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("link", { name: "Sign in with GitHub" })).toBeTruthy();
    expect(adminLink()).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/auth/logout", { method: "POST" });
  });
  it("chỉ gọi /me một lần khi chuyển trang", async () => {
    const fetchMock = api(signedIn);
    const router = renderAt("/");
    await screen.findByRole("link", { name: "Admin" });
    await act(() => router.navigate("/knowledge"));
    await act(() => router.navigate("/admin"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each<[string, Reply]>([
    ["mất mạng", offline],
    ["500", async () => Response.json({ error: {} }, { status: 500 })],
    ["trả HTML", async () => new Response("<!doctype html>")],
    ["body lạ", async () => Response.json({})],
  ])("/me lỗi (%s): báo lỗi, thử lại được", async (_name, reply) => {
    api(reply);
    renderAt("/admin");
    await screen.findByText("Could not check sign-in.");
    expect(signInLink()).toBeNull();
    expect(adminLink()).toBeNull();
    api(signedIn);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("You are signed in.")).toBeTruthy();
  });
  it("/me lỗi không ảnh hưởng trang public", async () => {
    api(offline);
    renderAt("/knowledge");
    expect(await screen.findByRole("heading", { level: 1, name: "Knowledge" })).toBeTruthy();
  });
  it.each<[string, Reply]>([
    ["500", async () => new Response(null, { status: 500 })],
    ["mất mạng", offline],
  ])("đăng xuất lỗi (%s): vẫn đăng nhập, hiện lỗi", async (_name, reply) => {
    api(signedIn, reply);
    renderAt("/admin");
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Sign out failed. Try again.");
    expect(screen.getByText("You are signed in.")).toBeTruthy();
    expect(adminLink()).not.toBeNull();
  });
});
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `npx vitest run apps/web/test/auth.test.tsx`
Expected: FAIL, không có "Sign in with GitHub".

- [ ] **Step 3: Cài đặt**

- `AuthProvider`: gọi `/api/v1/auth/me` khi mount và khi `retry`; non-ok, JSON hỏng, hoặc `authenticated` không phải boolean là `error`.
- `signOut`: `fetch("/api/v1/auth/logout", { method: "POST" })`; ok thì `signedOut` và trả `true`.
- `NavLinks`: thêm "Admin" trước "Settings" chỉ khi `signedIn`.
- `AdminPage`: heading "Admin"; `loading` "Checking sign-in…"; `signedOut` link `<a href="/api/v1/auth/github">` (không dùng `Link` của router, cần tải cả trang); `signedIn` "You are signed in." và nút "Sign out"; `error` "Could not check sign-in." và nút "Try again". Đăng xuất lỗi hiện `role="alert"`.

- [ ] **Step 4: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck; npm run build`
Expected: PASS, không lỗi; tổng gzip của các file `.js` trong output build dưới 250 KB.

- [ ] **Step 5: README**

Dòng trạng thái thành giai đoạn 3/8: layout, điều hướng, theme, đăng nhập trên giao diện. Ở mục đăng nhập local, bước mở URL thành: mở `http://localhost:8787/admin` rồi bấm "Sign in with GitHub".

- [ ] **Step 6: Commit**

```bash
git add apps/web README.md
git commit -m "feat(web): show sign-in state and admin page"
```

- [ ] **Step 7: Kiểm tra trên trình duyệt** (test jsdom không kiểm được CSS, CSP thật và `<dialog>` thật)

Chạy `npm run build`, `npm run dev:worker` ở chế độ nền, kiểm tra bằng trình duyệt:

| Thao tác | Mong đợi |
|---|---|
| `curl.exe -I http://localhost:8787/knowledge` | Có `content-security-policy` đúng nguyên văn |
| Mở lần lượt mọi trang, xem console | Không có lỗi, không có vi phạm CSP |
| Settings → Dark, tải lại trang | Vẫn tối, không nháy nền sáng |
| Settings → System, đổi theme của hệ điều hành hoặc giả lập `prefers-color-scheme` | Đổi theo |
| Rộng 360 px, mọi trang | Không cuộn ngang; sidebar ẩn; nút mở điều hướng hoạt động |
| Drawer: Tab, Escape | Focus nằm trong drawer; Escape đóng, focus về nút mở |
| Rộng 1280 px | Sidebar bên trái, không có nút mở |
| Chỉ dùng bàn phím từ đầu trang | Skip link hiện khi focus; mọi link, nút có viền focus thấy được |
| Chủ dự án: `/admin` → Sign in with GitHub → Sign out | Đăng nhập, link Admin hiện; đăng xuất, link ẩn |

Dừng tiến trình. Mục nào chưa làm được thì báo là chưa kiểm chứng.

---

## Để lại cho plan sau

| Nội dung | Giai đoạn |
|---|---|
| TanStack Query, shadcn/ui, form; route `/knowledge/:slug`; sidebar con (Getting Started, Categories, Tags); breadcrumb theo category; trang admin §12 | 4 |
| TOC bên phải và TOC thu gọn trên mobile | 5 |
| Search, command palette, status 404 và meta của §11, `X-Robots-Tag` | 6 |
| Registry và route tool, lazy-load | 7 |
| Recent tools, trang lỗi đăng nhập thân thiện, các lỗi nhỏ còn lại của giai đoạn 2, đo hiệu năng, deploy | 8 |
