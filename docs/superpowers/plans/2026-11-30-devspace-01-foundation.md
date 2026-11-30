# DevSpace Foundation Implementation Plan (giai đoạn 1/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng monorepo chạy được: domain rule có test, schema D1 đã migrate, Worker phục vụ SPA rỗng, CI kiểm tra mọi thứ.

**Architecture:** monorepo npm workspaces gồm `packages/shared`, `packages/core`, `apps/worker`, `apps/web`. Package thư viện export thẳng source TypeScript, không build. Một Worker phục vụ `/api/*` (Hono) và static assets từ `apps/web/dist`.

**Tech Stack:** Node 20.20.2, npm 10 workspaces, TypeScript 6.0, React 19.3, Vite 8.4, Hono 4.13, Drizzle ORM 0.45 / drizzle-kit 0.31, Wrangler 4.86.0, Vitest 4.1 với `@cloudflare/vitest-pool-workers` 0.15.1, ESLint 10.

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md)

## Global Constraints

- Chỉ dùng npm và Node 20 đã cài (`>=20.19`). Không cài pnpm, không nâng Node. `typescript` giữ `~6.0.3` (typescript-eslint chưa hỗ trợ 6.1 trở lên).
- Ghim chính xác `wrangler@4.86.0` (bản mới nhất còn hỗ trợ Node 20) và `@cloudflare/vitest-pool-workers@0.15.1` (đi cùng wrangler 4.86.0). Không nâng hai gói này, không dùng `@cloudflare/vitest-plugin`.
- Phụ thuộc: `shared` không phụ thuộc gì; `core` chỉ phụ thuộc `shared`; `apps/web` chỉ phụ thuộc `shared`. `core` không import gì của Cloudflare.
- Thời gian là integer epoch milliseconds. ID là UUID dạng text.
- `content_markdown` tối đa 102400 byte UTF-8. Category sâu tối đa 3 cấp.
- Lỗi API: `{ "error": { "code", "message", "fields?" } }`.
- Giao diện tiếng Anh.
- Không thêm lớp hay dependency chưa có việc dùng tới. Tailwind, React Router, TanStack Query để giai đoạn 3.
- `.dev.vars` không được commit.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. Title tiếng Việt dạng NFD (hay gặp khi gõ trên macOS) phải ra cùng slug với dạng NFC. Test ở Task 1.
2. Title chỉ có ký hiệu hoặc chữ không Latin (`###`, `日本語`) cho slug rỗng; lưu phải bị từ chối, không lưu slug rỗng. Test ở Task 1 và 2.
3. Giới hạn nội dung tính theo byte, không theo ký tự: chữ tiếng Việt chạm trần sớm hơn. Test ở Task 2.
4. Chuyển một category đang có con xuống dưới category khác có thể vượt 3 cấp dù bản thân nó thì không. Test ở Task 3.
5. Đường dẫn API sai phải trả JSON 404, không trả HTML của SPA; `/apiary` không phải API. Test ở Task 4.

## Điều kiện trước khi chạy

- `node -v` ra `v20.20.2` (hoặc `>=20.19`), `npm -v` ra `10.*`. Chưa đạt thì dừng.
- Node 20 đã hết hỗ trợ từ 30/04/2026, không còn bản vá bảo mật. Chấp nhận theo quyết định của chủ dự án.

---

### Task 1: Workspace và `packages/shared`

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `eslint.config.js`, `vitest.config.ts`, `.gitignore`
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`, `packages/shared/src/knowledge.ts`, `packages/shared/src/text.ts`
- Test: `packages/shared/src/text.test.ts`

**Interfaces:**
- Produces (package `@devspace/shared`):
  - `foldText(input: string): string`
  - `slugify(input: string): string`
  - `KNOWLEDGE_TYPES`, `type KnowledgeType`; `KNOWLEDGE_STATUSES`, `type KnowledgeStatus`; `PROGRAMMING_LANGUAGES`, `type ProgrammingLanguage`
  - `MAX_CONTENT_BYTES = 102400`, `MAX_CATEGORY_DEPTH = 3`
  - `interface KnowledgeFields { title: string; slug: string; summary: string; type: KnowledgeType; contentMarkdown: string; language: ProgrammingLanguage | null; categoryId: string | null; tagIds: string[]; sourceUrl: string | null; seoTitle: string | null; seoDescription: string | null }`

- [ ] **Step 1: Tạo workspace**

`git init -b main`. Root `package.json`: `private: true`, `type: "module"`, `workspaces: ["packages/*", "apps/*"]`, `engines.node: ">=20.19"`, scripts:

| Script | Lệnh |
|---|---|
| `dev:web` | `npm run dev -w @devspace/web` |
| `dev:worker` | `npm run dev -w @devspace/worker` |
| `build` | `npm run build -w @devspace/web` |
| `test` | `npm run build && vitest run` |
| `lint` | `eslint .` |
| `typecheck` | `npm run typecheck --workspaces --if-present` |

`build`, `test` và `dev:*` chỉ chạy được từ Task 4, khi đã có hai app.

Root devDependencies: `typescript@~6.0.3`, `vitest@~4.1.0`, `eslint@^10`, `@eslint/js@^10`, `typescript-eslint@^8.74`, `@types/node@^20`.

`tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noEmit`, `target: "ES2022"`, `lib: ["ES2022", "DOM"]`, `module: "ESNext"`, `moduleResolution: "bundler"`, `skipLibCheck`.

`eslint.config.js`: flat config gồm `@eslint/js` recommended và `typescript-eslint` recommended; ignore `**/dist`, `**/.wrangler`, `**/worker-configuration.d.ts`, `apps/worker/migrations`.

`vitest.config.ts`: `test.projects = ["packages/*", "apps/*"]`.

`.gitignore`: `node_modules`, `dist`, `.wrangler`, `.dev.vars`, `worker-configuration.d.ts`, `coverage`, `*.log`, `graphify-out`, `.claude/settings.local.json`.

`packages/shared/package.json`: name `@devspace/shared`, `exports: { ".": "./src/index.ts" }`, script `typecheck: "tsc -p tsconfig.json"`.

Run: `npm install`
Expected: thành công, không có cảnh báo `EBADENGINE`. Nếu có, hạ gói bị cảnh báo xuống bản mới nhất còn hỗ trợ Node 20.

- [ ] **Step 2: Viết test thất bại** (`text.test.ts`)

```ts
import { describe, expect, it } from "vitest";
import { foldText, slugify } from "./text";

describe("foldText", () => {
  it("bỏ dấu và đổi đ thành d", () => {
    expect(foldText("Đường Dẫn Tiếng Việt")).toBe("duong dan tieng viet");
  });
  it("cho cùng kết quả với NFC và NFD", () => {
    const title = "Quản lý trạng thái";
    expect(foldText(title.normalize("NFD"))).toBe(foldText(title.normalize("NFC")));
  });
});

describe("slugify", () => {
  it.each([
    ["React Hooks: useDebounce()", "react-hooks-usedebounce"],
    ["  Đóng gói --- dữ liệu  ", "dong-goi-du-lieu"],
    ["Quản lý".normalize("NFD"), "quan-ly"],
    ["###", ""],
    ["日本語", ""],
  ])("%j thành %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});
```

- [ ] **Step 3: Chạy để thấy fail**

Run: `npx vitest run packages/shared`
Expected: FAIL, không tìm thấy module `./text`.

- [ ] **Step 4: Cài đặt `text.ts` và `knowledge.ts`**

`foldText`: NFD, xóa `\p{M}`, `đ`/`Đ` thành `d`, lowercase. `slugify`: `foldText`, mọi chuỗi ngoài `[a-z0-9]` thành một `-`, cắt `-` ở hai đầu.

Giá trị trong `knowledge.ts` (khai báo `as const`):
- types: `hook`, `snippet`, `tip`, `trick`, `note`, `reference`
- statuses: `draft`, `published`
- languages: `typescript`, `javascript`, `tsx`, `jsx`, `html`, `css`, `json`, `bash`, `sql`, `python`, `java`, `kotlin`, `swift`, `dart`, `go`, `rust`, `csharp`, `yaml`, `xml`, `markdown`

`index.ts` re-export cả hai file.

- [ ] **Step 5: Kiểm tra**

Run: `npx vitest run packages/shared; npm run lint; npm run typecheck`
Expected: test PASS, lint và typecheck không lỗi.

- [ ] **Step 6: Commit**

```bash
git add .
git commit -m "chore: set up workspace and shared package"
```

---

### Task 2: Domain – vòng đời knowledge

**Files:**
- Create: `packages/core/package.json`, `packages/core/tsconfig.json`, `packages/core/src/index.ts`, `packages/core/src/errors.ts`, `packages/core/src/knowledge.ts`
- Test: `packages/core/src/knowledge.test.ts`

**Interfaces:**
- Consumes: `KnowledgeFields`, `KnowledgeStatus`, `MAX_CONTENT_BYTES` từ `@devspace/shared`.
- Produces (package `@devspace/core`, cấu hình như `shared`, dependency `@devspace/shared: "*"`):

```ts
type DomainErrorCode = "validation" | "conflict" | "content_too_large" | "category_depth" | "category_cycle" | "category_in_use";
class DomainError extends Error {
  constructor(readonly code: DomainErrorCode, message: string, readonly fields?: Record<string, string>);
}

interface KnowledgeItem extends KnowledgeFields { id: string; status: KnowledgeStatus; isFavorite: boolean; createdAt: number; updatedAt: number; publishedAt: number | null }
interface KnowledgeDraft { knowledgeId: string; fields: KnowledgeFields; updatedAt: number }
interface KnowledgeState { item: KnowledgeItem; draft: KnowledgeDraft | null }

validateForSave(fields: KnowledgeFields): void
validateForPublish(fields: KnowledgeFields): void
currentUpdatedAt(state: KnowledgeState): number            // draft?.updatedAt ?? item.updatedAt
createKnowledge(id: string, fields: KnowledgeFields, now: number): KnowledgeState
saveKnowledge(state: KnowledgeState, fields: KnowledgeFields, expectedUpdatedAt: number, now: number): KnowledgeState
publishKnowledge(state: KnowledgeState, expectedUpdatedAt: number, now: number): KnowledgeState
unpublishKnowledge(state: KnowledgeState, expectedUpdatedAt: number, now: number): KnowledgeState
discardDraft(state: KnowledgeState, expectedUpdatedAt: number): KnowledgeState
setFavorite(state: KnowledgeState, isFavorite: boolean): KnowledgeState
```

Mọi hàm trả object mới, không sửa input. Hàm có `expectedUpdatedAt` ném `conflict` khi khác `currentUpdatedAt(state)`.

- [ ] **Step 1: Viết test thất bại**

```ts
import type { KnowledgeFields } from "@devspace/shared";
import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import * as k from "./knowledge";

const fields = (patch: Partial<KnowledgeFields> = {}): KnowledgeFields => ({
  title: "Debounce", slug: "debounce", summary: "", type: "hook", contentMarkdown: "body",
  language: null, categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null,
  ...patch,
});
const code = (fn: () => unknown) => {
  try { fn(); } catch (e) { return e instanceof DomainError ? e.code : e; }
  return "no error";
};
const published = () => k.publishKnowledge(k.createKnowledge("id", fields(), 1), 1, 2);
const withDraft = () => k.saveKnowledge(published(), fields({ title: "New" }), 2, 3);

describe("validate", () => {
  it.each([
    { title: "  " }, { slug: "" }, { slug: "Có Dấu" }, { slug: "a--b" },
    { type: "other" as never }, { sourceUrl: "javascript:alert(1)" }, { sourceUrl: "not a url" },
  ])("từ chối %j", (patch) => {
    expect(code(() => k.validateForSave(fields(patch)))).toBe("validation");
  });
  it("cho lưu nội dung trống nhưng không cho publish", () => {
    expect(() => k.validateForSave(fields({ contentMarkdown: "" }))).not.toThrow();
    expect(code(() => k.validateForPublish(fields({ contentMarkdown: " \n " })))).toBe("validation");
  });
  it("tính giới hạn theo byte UTF-8", () => {
    expect(() => k.validateForSave(fields({ contentMarkdown: "a".repeat(102400) }))).not.toThrow();
    expect(code(() => k.validateForSave(fields({ contentMarkdown: "a".repeat(102401) })))).toBe("content_too_large");
    // "ệ" chiếm 3 byte: 34134 ký tự = 102402 byte
    expect(code(() => k.validateForSave(fields({ contentMarkdown: "ệ".repeat(34134) })))).toBe("content_too_large");
  });
});

describe("vòng đời", () => {
  it("tạo bài ở trạng thái draft", () => {
    expect(k.createKnowledge("id", fields(), 1)).toMatchObject({
      item: { id: "id", status: "draft", isFavorite: false, createdAt: 1, updatedAt: 1, publishedAt: null },
      draft: null,
    });
  });
  it("lưu bài chưa publish thì sửa thẳng item", () => {
    const next = k.saveKnowledge(k.createKnowledge("id", fields(), 1), fields({ title: "New" }), 1, 5);
    expect(next).toMatchObject({ item: { title: "New", updatedAt: 5 }, draft: null });
  });
  it("lưu bài đã publish thì chỉ tạo bản nháp", () => {
    const before = published();
    const next = k.saveKnowledge(before, fields({ title: "New" }), 2, 3);
    expect(next.item).toEqual(before.item);
    expect(next.draft).toMatchObject({ knowledgeId: "id", updatedAt: 3, fields: { title: "New" } });
    expect(before.draft).toBeNull();
  });
  it("publish chép bản nháp và giữ ngày publish đầu tiên", () => {
    expect(k.publishKnowledge(withDraft(), 3, 9)).toMatchObject({
      item: { title: "New", status: "published", publishedAt: 2, updatedAt: 9 }, draft: null,
    });
  });
  it("publish lại sau khi unpublish vẫn giữ ngày đầu tiên", () => {
    const off = k.unpublishKnowledge(published(), 2, 4);
    expect(k.publishKnowledge(off, 4, 8).item.publishedAt).toBe(2);
  });
  it("unpublish gộp bản nháp", () => {
    expect(k.unpublishKnowledge(withDraft(), 3, 9)).toMatchObject({
      item: { title: "New", status: "draft", publishedAt: 2, updatedAt: 9 }, draft: null,
    });
  });
  it("discard xóa bản nháp, giữ bản public", () => {
    expect(k.discardDraft(withDraft(), 3)).toEqual(published());
  });
  it("publish, unpublish, discard không có gì để làm thì giữ nguyên", () => {
    const pub = published();
    const draft = k.createKnowledge("id", fields(), 1);
    expect(k.publishKnowledge(pub, 2, 9)).toEqual(pub);
    expect(k.unpublishKnowledge(draft, 1, 9)).toEqual(draft);
    expect(k.discardDraft(pub, 2)).toEqual(pub);
  });
  it("favorite không đổi updatedAt và không tạo bản nháp", () => {
    expect(k.setFavorite(published(), true)).toMatchObject({ item: { isFavorite: true, updatedAt: 2 }, draft: null });
  });
  it.each([
    ["save", () => k.saveKnowledge(withDraft(), fields(), 2, 9)],
    ["publish", () => k.publishKnowledge(withDraft(), 2, 9)],
    ["unpublish", () => k.unpublishKnowledge(withDraft(), 2, 9)],
    ["discard", () => k.discardDraft(withDraft(), 2)],
  ])("%s với updatedAt cũ báo conflict", (_name, run) => {
    expect(code(run)).toBe("conflict");
  });
});
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `npm install; npx vitest run packages/core`
Expected: FAIL, không tìm thấy module `./errors`.

- [ ] **Step 3: Cài đặt `errors.ts` và `knowledge.ts`**

`validateForSave`: `title` sau trim không rỗng; `slug` khớp `^[a-z0-9]+(-[a-z0-9]+)*$`; `type` thuộc `KNOWLEDGE_TYPES`; `sourceUrl` khác null phải parse được bằng `URL` và protocol là `http:` hoặc `https:`; byte đo bằng `TextEncoder`. Lỗi `validation` kèm `fields` theo tên field. `createKnowledge` và `saveKnowledge` gọi `validateForSave`; `publishKnowledge` gọi `validateForPublish` trên nội dung sắp public.

- [ ] **Step 4: Kiểm tra**

Run: `npx vitest run packages/core; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 5: Commit**

```bash
git add packages/core package-lock.json
git commit -m "feat(core): add knowledge lifecycle rules"
```

---

### Task 3: Domain – category

**Files:**
- Create: `packages/core/src/category.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/src/category.test.ts`

**Interfaces:**
- Consumes: `DomainError`, `MAX_CATEGORY_DEPTH`.
- Produces:

```ts
interface Category { id: string; name: string; slug: string; parentId: string | null; description: string; icon: string | null; sortOrder: number }
assertValidParent(categories: readonly Category[], categoryId: string, parentId: string | null): void
assertCategoryDeletable(usage: { childCount: number; itemCount: number; draftCount: number }): void
```

`categoryId` chưa có trong `categories` nghĩa là category mới. Cấp gốc là 1.

- [ ] **Step 1: Viết test thất bại**

```ts
import { describe, expect, it } from "vitest";
import { assertCategoryDeletable, assertValidParent, type Category } from "./category";

const c = (id: string, parentId: string | null = null): Category =>
  ({ id, name: id, slug: id, parentId, description: "", icon: null, sortOrder: 0 });
// a > b > c ; x > y
const tree = [c("a"), c("b", "a"), c("c", "b"), c("x"), c("y", "x")];
const check = (id: string, parent: string | null) => () => assertValidParent(tree, id, parent);

describe("assertValidParent", () => {
  it.each([["new", null], ["new", "b"], ["y", "b"], ["x", "a"], ["b", null]])(
    "cho phép %s dưới %s", (id, parent) => { expect(check(id, parent)).not.toThrow(); });
  it.each([["a", "a"], ["a", "c"], ["b", "c"]])("chặn vòng: %s dưới %s", (id, parent) => {
    expect(check(id, parent)).toThrow(expect.objectContaining({ code: "category_cycle" }));
  });
  it.each([["new", "c"], ["x", "b"]])("chặn quá 3 cấp: %s dưới %s", (id, parent) => {
    expect(check(id, parent)).toThrow(expect.objectContaining({ code: "category_depth" }));
  });
  it("từ chối parent không tồn tại", () => {
    expect(check("a", "nope")).toThrow(expect.objectContaining({ code: "validation" }));
  });
});

describe("assertCategoryDeletable", () => {
  const empty = { childCount: 0, itemCount: 0, draftCount: 0 };
  it("cho xóa category trống", () => { expect(() => assertCategoryDeletable(empty)).not.toThrow(); });
  it.each(["childCount", "itemCount", "draftCount"])("chặn khi %s > 0", (key) => {
    expect(() => assertCategoryDeletable({ ...empty, [key]: 1 }))
      .toThrow(expect.objectContaining({ code: "category_in_use" }));
  });
});
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `npx vitest run packages/core/src/category.test.ts`
Expected: FAIL, không tìm thấy module `./category`.

- [ ] **Step 3: Cài đặt hai hàm**

Điều kiện độ sâu: `depth(parent) + height(subtree của categoryId) <= MAX_CATEGORY_DEPTH`, category mới có height 1. Kiểm tra vòng trước độ sâu.

- [ ] **Step 4: Kiểm tra**

Run: `npx vitest run packages/core; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 5: Commit**

```bash
git add packages/core
git commit -m "feat(core): add category rules"
```

---

### Task 4: Worker và web shell

**Files:**
- Create: `apps/web/{package.json,tsconfig.json,vite.config.ts,index.html}`, `apps/web/src/{main.tsx,App.tsx}`
- Create: `apps/worker/{package.json,tsconfig.json,wrangler.jsonc,vitest.config.ts}`, `apps/worker/src/index.ts`
- Test: `apps/web/src/App.test.tsx`, `apps/worker/test/routing.test.ts`

**Interfaces:**
- Produces: `apps/worker/src/index.ts` export default một `Hono<{ Bindings: Env }>`; `Env` do `wrangler types` sinh, gồm `ASSETS: Fetcher`. `App(): JSX.Element`.

- [ ] **Step 1: Cấu hình hai app**

`@devspace/web`: dependencies `react@^19.3`, `react-dom@^19.3`; devDependencies `vite@^8.4`, `@vitejs/plugin-react@^6.3`, `@types/react@^19.3`, `@types/react-dom@^19.3`; scripts `dev: vite`, `build: vite build`, `typecheck: tsc -p tsconfig.json`. `vite.config.ts` có proxy `/api` tới `http://localhost:8787`. `index.html` có `lang="en"`, title `DevSpace`, mount `#root`. `tsconfig.json` thêm `jsx: "react-jsx"`.

`@devspace/worker`: dependencies `hono@^4.13`, `@devspace/core`, `@devspace/shared` (`"*"`); devDependencies `wrangler@4.86.0`, `@cloudflare/vitest-pool-workers@0.15.1` (cả hai không dùng `^`); scripts `dev: wrangler dev --port 8787`, `typecheck: wrangler types && tsc -p tsconfig.json`. `tsconfig.json` ghi đè `lib: ["ES2022"]` (kiểu runtime lấy từ `wrangler types`), `types` gồm `@cloudflare/vitest-pool-workers/types`, include `src`, `test`, `worker-configuration.d.ts`.

`wrangler.jsonc`:

```jsonc
{
  "name": "devspace",
  "main": "src/index.ts",
  "compatibility_date": "2026-04-01",
  "assets": {
    "directory": "../web/dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/*", "!/assets/*"]
  }
}
```

`vitest.config.ts` của worker: `defineConfig` với plugin `cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })` import từ `@cloudflare/vitest-pool-workers`.

Run: `npm install`
Expected: thành công, không có `EBADENGINE`.

- [ ] **Step 2: Viết test thất bại**

`App.test.tsx`:

```tsx
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { App } from "./App";

it("hiện tên sản phẩm", () => { expect(renderToString(<App />)).toContain("DevSpace"); });
```

`routing.test.ts`:

```ts
import { env } from "cloudflare:workers";
import { beforeEach, expect, it, vi } from "vitest";
import app from "../src/index";

const assets = { fetch: vi.fn(async () => new Response("shell")) };
const call = (path: string, method = "GET") => app.request(path, { method }, { ...env, ASSETS: assets });
beforeEach(() => { assets.fetch.mockClear(); });

it.each([["/api", "GET"], ["/api/v1/nope", "GET"], ["/api/v1/nope", "POST"]])(
  "%s %s trả 404 JSON", async (path, method) => {
    const res = await call(path, method);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "not_found", message: "Not found" } });
    expect(assets.fetch).not.toHaveBeenCalled();
  });

it.each(["/", "/knowledge/abc", "/apiary"])("%s lấy từ assets", async (path) => {
  expect(await (await call(path)).text()).toBe("shell");
});
```

- [ ] **Step 3: Chạy để thấy fail**

Run: `npm test`
Expected: FAIL, thiếu `App` và `../src/index`. Nếu `npm run build` fail trước vì thiếu `App.tsx`, đó cũng là fail mong đợi.

- [ ] **Step 4: Cài đặt**

`App` trả `<main><h1>DevSpace</h1></main>`. Worker: `/api` và `/api/*` trả JSON 404 như test; mọi đường dẫn còn lại trả `c.env.ASSETS.fetch(c.req.raw)`.

- [ ] **Step 5: Kiểm tra bằng test**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 6: Kiểm tra trên Worker thật ở local** (test dùng assets giả nên bước này mới kiểm chứng cấu hình)

Chạy `npm run build`, rồi `npm run dev:worker` ở chế độ nền. Gọi:
- `http://localhost:8787/knowledge/abc` → 200, HTML có `<title>DevSpace</title>`.
- `http://localhost:8787/api/v1/nope` → 404, JSON như trên.

Dừng tiến trình sau khi kiểm tra.

- [ ] **Step 7: Commit**

```bash
git add apps package-lock.json
git commit -m "feat: serve web shell and API fallback from worker"
```

---

### Task 5: Schema D1 và migration

**Files:**
- Create: `apps/worker/src/db/schema.ts`, `apps/worker/drizzle.config.ts`, `apps/worker/migrations/*` (sinh ra), `apps/worker/test/apply-migrations.ts`, `apps/worker/test/env.d.ts`
- Modify: `apps/worker/{package.json,wrangler.jsonc,vitest.config.ts}`
- Test: `apps/worker/test/schema.test.ts`

**Interfaces:**
- Consumes: `KNOWLEDGE_TYPES`, `KNOWLEDGE_STATUSES`, `KnowledgeFields`.
- Produces: binding `DB: D1Database`; export từ `schema.ts`: `knowledgeItems`, `knowledgeDrafts`, `categories`, `tags`, `knowledgeTags`, `sessions`. Property camelCase, cột snake_case.

- [ ] **Step 1: Cấu hình**

Thêm `drizzle-orm@^0.45.4`; dev `drizzle-kit@^0.31.11`. Scripts: `db:generate: drizzle-kit generate`, `db:migrate:local: wrangler d1 migrations apply devspace --local`. `drizzle.config.ts`: `dialect: "sqlite"`, `schema: "./src/db/schema.ts"`, `out: "./migrations"`.

Thêm vào `wrangler.jsonc` (ID thật tạo ở giai đoạn 8; local không cần):

```jsonc
"d1_databases": [{
  "binding": "DB",
  "database_name": "devspace",
  "database_id": "00000000-0000-0000-0000-000000000000",
  "migrations_dir": "migrations"
}]
```

`vitest.config.ts`: truyền cho `cloudflareTest` một hàm async đọc `readD1Migrations(path.join(import.meta.dirname, "migrations"))` (import từ `@cloudflare/vitest-pool-workers`) và trả `{ wrangler, miniflare: { bindings: { TEST_MIGRATIONS } } }`; `test.setupFiles: ["./test/apply-migrations.ts"]`.

`apply-migrations.ts`: gọi `applyD1Migrations(env.DB, env.TEST_MIGRATIONS)` (`applyD1Migrations` từ `cloudflare:test`, `env` từ `cloudflare:workers`). `env.d.ts` khai báo kiểu `TEST_MIGRATIONS: D1Migration[]` để typecheck qua.

- [ ] **Step 2: Viết test thất bại**

```ts
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const run = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args).run();
const all = async (sql: string, ...args: unknown[]) => (await env.DB.prepare(sql).bind(...args).all()).results;
const names = async (type: string) => (await all("SELECT name FROM sqlite_master WHERE type = ?", type)).map((r) => r.name);
const item = (id: string, slug = id, status = "draft", categoryId: string | null = null) =>
  run("INSERT INTO knowledge_items (id, title, slug, type, status, category_id, created_at, updated_at) VALUES (?, 't', ?, 'note', ?, ?, 1, 1)",
    id, slug, status, categoryId);
const category = (id: string, parentId: string | null = null) =>
  run("INSERT INTO categories (id, name, slug, parent_id) VALUES (?, ?, ?, ?)", id, id, id, parentId);

describe("schema", () => {
  it("có đủ bảng và index", async () => {
    expect(await names("table")).toEqual(expect.arrayContaining(
      ["knowledge_items", "knowledge_drafts", "categories", "tags", "knowledge_tags", "sessions", "knowledge_fts"]));
    expect(await names("index")).toEqual(expect.arrayContaining(["knowledge_items_status_published_idx",
      "knowledge_items_status_updated_idx", "knowledge_items_category_idx", "knowledge_tags_tag_idx"]));
  });
  it("slug là duy nhất", async () => {
    await item("u1", "same");
    await expect(item("u2", "same")).rejects.toThrow(/UNIQUE/);
  });
  it("chặn status và type lạ", async () => {
    await expect(item("s1", "s1", "archived")).rejects.toThrow(/CHECK/);
    await expect(run("INSERT INTO knowledge_items (id, title, slug, type, created_at, updated_at) VALUES ('s2','t','s2','other',1,1)"))
      .rejects.toThrow(/CHECK/);
  });
  it("xóa bài kéo theo bản nháp và tag link; xóa tag gỡ link", async () => {
    await item("d1");
    await item("d2");
    await run("INSERT INTO tags (id, name, slug) VALUES ('t1','t1','t1'), ('t2','t2','t2')");
    await run("INSERT INTO knowledge_tags (knowledge_id, tag_id) VALUES ('d1','t1'), ('d2','t2')");
    await run("INSERT INTO knowledge_drafts (knowledge_id, payload, updated_at) VALUES ('d1','{}',1)");
    await run("DELETE FROM knowledge_items WHERE id = 'd1'");
    await run("DELETE FROM tags WHERE id = 't2'");
    expect(await all("SELECT * FROM knowledge_drafts WHERE knowledge_id = 'd1'")).toEqual([]);
    expect(await all("SELECT * FROM knowledge_tags WHERE knowledge_id IN ('d1','d2')")).toEqual([]);
  });
  it("không xóa được category còn con hoặc còn bài", async () => {
    await category("p");
    await category("child", "p");
    await item("in-child", "in-child", "draft", "child");
    await expect(run("DELETE FROM categories WHERE id = 'p'")).rejects.toThrow(/FOREIGN KEY/);
    await expect(run("DELETE FROM categories WHERE id = 'child'")).rejects.toThrow(/FOREIGN KEY/);
  });
  it("tìm theo tiền tố trong FTS", async () => {
    await run("INSERT INTO knowledge_fts (knowledge_id, title, summary, body) VALUES ('f1','hook','','usedebounce use debounce')");
    expect(await all("SELECT knowledge_id FROM knowledge_fts WHERE knowledge_fts MATCH ?", '"debou"*'))
      .toEqual([{ knowledge_id: "f1" }]);
  });
});
```

- [ ] **Step 3: Chạy để thấy fail**

Run: `npm install; npm test`
Expected: `schema.test.ts` FAIL (chưa có thư mục migration hoặc bảng).

- [ ] **Step 4: Viết `schema.ts` theo bảng dưới, sinh migration**

| Bảng | Cột (`?` là nullable, còn lại NOT NULL) |
|---|---|
| `knowledge_items` | `id` PK, `title`, `slug` unique, `summary` default `''`, `type`, `content_markdown` default `''`, `language?`, `category_id?` FK `categories` restrict, `source_url?`, `status` default `'draft'`, `is_favorite` boolean default false, `seo_title?`, `seo_description?`, `created_at`, `updated_at`, `published_at?` |
| `knowledge_drafts` | `knowledge_id` PK FK cascade, `payload` text mode json kiểu `KnowledgeFields`, `updated_at` |
| `categories` | `id` PK, `name`, `slug` unique, `parent_id?` FK chính nó restrict, `description` default `''`, `icon?`, `sort_order` default 0 |
| `tags` | `id` PK, `name`, `slug` unique |
| `knowledge_tags` | `knowledge_id` FK cascade, `tag_id` FK cascade, PK ghép |
| `sessions` | `token_hash` PK, `expires_at`, `created_at` |

CHECK cho `type` và `status` lấy giá trị từ hằng trong `shared`. Tên index đúng như test.

Run: `npm run db:generate -w @devspace/worker`
Run: `npm run db:generate -w @devspace/worker -- --custom --name=search_fts`

Điền file `search_fts` vừa tạo:

```sql
CREATE VIRTUAL TABLE knowledge_fts USING fts5(knowledge_id UNINDEXED, title, summary, body);
```

- [ ] **Step 5: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck; npm run db:migrate:local -w @devspace/worker`
Expected: test PASS, không lỗi, hai migration apply thành công.

Run: `npm run db:generate -w @devspace/worker`
Expected: báo không có thay đổi schema.

- [ ] **Step 6: Commit**

```bash
git add apps/worker package-lock.json
git commit -m "feat(worker): add D1 schema and migrations"
```

---

### Task 6: CI và README

**Files:**
- Create: `.github/workflows/ci.yml`, `README.md`

**Interfaces:**
- Consumes: scripts `lint`, `typecheck`, `test` ở root.

- [ ] **Step 1: Viết workflow**

Trigger `push` và `pull_request`; `ubuntu-latest`; `actions/checkout@v5`, `actions/setup-node@v5` với Node 20 và `cache: npm`; chạy `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`.

- [ ] **Step 2: Viết README**

Gồm: yêu cầu cài đặt, `npm install`, `db:migrate:local`, `npm run build`, `npm run dev:worker` (cổng 8787) và `npm run dev:web` (cổng 5173) ở hai terminal, `npm test`, cấu trúc bốn package, link tới spec.

- [ ] **Step 3: Commit**

```bash
git add .github README.md
git commit -m "ci: add checks workflow and readme"
```

- [ ] **Step 4: Kiểm tra trên bản sạch**

Run: `git clone . <thư mục trống ngoài dự án>`, rồi trong đó `npm ci; npm run lint; npm run typecheck; npm test`
Expected: tất cả thành công. Workflow chỉ chạy thật khi có remote GitHub; chưa có thì báo là chưa kiểm chứng.

---

## Để lại cho plan sau

| Nội dung spec | Giai đoạn |
|---|---|
| §8 OAuth, session, CSRF | 2 |
| §12 layout, theme; §8 CSP | 3 |
| Repository, use case, Zod schema, API §9, slug trùng 409, trang admin | 4 |
| Renderer Markdown, editor | 5 |
| `normalizeText` tách camelCase, FTS, reindex, §11 SEO | 6 |
| §13 tools | 7 |
| Favorites, backup, đo CPU, tạo D1 thật, deploy | 8 |
