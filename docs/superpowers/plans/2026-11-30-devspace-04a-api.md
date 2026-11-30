# DevSpace Knowledge API Implementation Plan (giai đoạn 4a/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** API đầy đủ cho kiến thức, category, tag và vòng đời nội dung: owner quản lý qua `/api/v1/admin/*`, ai cũng đọc được bài đã publish qua API public.

**Architecture:** `shared` giữ Zod schema và kiểu API. `core` giữ repository interface và use case (test bằng repository in-memory), không biết Cloudflare. `apps/worker` giữ repository D1, route Hono và ánh xạ lỗi. Chống ghi đè bằng một câu lệnh guard đứng đầu mỗi `db.batch`, nên kiểm tra phiên bản và ghi nằm trong cùng transaction.

**Tech Stack:** TypeScript 6.0, Zod 4, Hono 4.13, D1 (prepared statement, `batch`), Vitest 4.1 với `@cloudflare/vitest-plugin`.

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§6, §7, §9, §15, §16)

## Phạm vi

Giai đoạn 4 tách hai plan: **4a** (plan này) là API; **4b** là trang admin, trang danh sách và trang đọc ở web. Search (`q` của API public, FTS, reindex) thuộc giai đoạn 6.

## Global Constraints

- Node `>=24.15`, npm 11, `typescript` `~6.0.3`, `vitest` `~4.1.0`.
- Dependency mới duy nhất: `zod@^4.6` cho `@devspace/shared`.
- `shared` không phụ thuộc package nội bộ; `core` chỉ phụ thuộc `shared`, không import gì của Cloudflare.
- Thời gian là integer epoch milliseconds UTC. ID là UUID dạng text.
- Slug khớp `^[a-z0-9]+(-[a-z0-9]+)*$`; slug bài trùng với bài hoặc bản nháp khác thì 409, kiểm tra cả khi Save và Publish.
- `content_markdown` tối đa 102400 byte UTF-8, vượt thì 413. Category sâu tối đa 3 cấp.
- Lỗi: `{ "error": { "code", "message", "fields?" } }` với 400, 401, 403, 404, 409, 413 (500 cho lỗi không lường trước).
- Mỗi request dưới 50 query D1; ghi nhiều dòng thì gộp câu lệnh. Mỗi câu lệnh tối đa 100 tham số: danh sách ID truyền bằng một tham số JSON qua `json_each`.
- Query qua Drizzle hoặc bind parameter; không nối chuỗi giá trị vào SQL.
- API public chỉ trả bài `published`; bản nháp trả 404 như không tồn tại. `Cache-Control: public, max-age=60` cho response public thành công; admin `no-store`.
- List không kèm `content_markdown`. `pageSize` mặc định 20, tối đa 50.
- Không sửa schema database.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. Hai request ghi cùng dựa trên một phiên bản (hai tab): request sau nhận 409 `conflict`, không ghi dở dang gì (item, tag, bản nháp giữ nguyên). Test ở Task 5.
2. Slug trùng với slug trong **bản nháp** của bài khác bị 409; lưu lại đúng slug của chính mình thì được. Test ở Task 2 và 5.
3. Bản nháp của bài đã publish không lộ qua list, chi tiết, `total` hay filter của API public. Test ở Task 6.
4. Body không phải JSON, quá lớn, hoặc sai kiểu: 400 hoặc 413 dạng JSON, không 500. Test ở Task 4 và 5.
5. Tham chiếu đã mất: `categoryId` hay tag không tồn tại cho 400 (không phải lỗi foreign key 500); tag bị xóa nằm trong bản nháp không chặn publish; category chỉ còn bản nháp tham chiếu không xóa được. Test ở Task 2, 3, 5.

## Quyết định của plan (cần duyệt)

| Quyết định | Lý do |
|---|---|
| `PATCH` bài nhận `{ updatedAt, fields }` với đủ mọi field sửa được | Editor luôn gửi cả form; domain nhận đủ field |
| `publish` nhận thêm `fields` tùy chọn | §7: Publish lưu thay đổi đang có trong cùng một batch |
| `delete` bài cũng đòi `updatedAt` | §7: mọi request ghi gửi phiên bản đang biết; favorite thì không |
| Slug trùng có mã riêng `slug_taken` (409), phiên bản cũ là `conflict` (409) | Editor cần phân biệt hai trường hợp |
| Vòng và quá độ sâu category trả 400; đang được dùng trả 409 | §9 chỉ định 409 cho trường hợp đang được dùng |
| Tối đa 20 tag mỗi bài; body tối đa 768 KB | Giữ trong giới hạn CPU và query của Free |
| `sort=title` và `q` của admin xử lý trong Worker | SQLite không so sánh được chữ có dấu tiếng Việt |
| `q` của API public bị bỏ qua tới giai đoạn 6 | Search toàn văn làm một lần |

## Cấu trúc file

| File | Trách nhiệm |
|---|---|
| `packages/shared/src/api.ts` | Zod schema của request và query, kiểu response |
| `packages/core/src/ports.ts` | Repository interface, `Tag` |
| `packages/core/src/knowledgeUseCases.ts` | Vòng đời bài |
| `packages/core/src/taxonomyUseCases.ts` | Category, tag |
| `apps/worker/src/repos/{taxonomy,knowledge,knowledgeQueries}.ts` | D1: category và tag, đọc ghi một bài, đọc danh sách |
| `apps/worker/src/http/validate.ts` | Đọc và kiểm body, query |
| `apps/worker/src/routes/{adminTaxonomy,adminKnowledge,public}.ts` | Route |
| `apps/worker/src/services.ts` | Ghép use case với repository D1 |

---

### Task 1: Schema và kiểu API (`shared`)

**Files:**
- Create: `packages/shared/src/api.ts`
- Modify: `packages/shared/src/index.ts`, `packages/shared/package.json`, `package-lock.json`
- Test: `packages/shared/src/api.test.ts`

**Interfaces (Produces, từ `@devspace/shared`):**

| Schema | Shape (mặc định, giới hạn) |
|---|---|
| `knowledgeFieldsSchema` | đủ field của `KnowledgeFields`; `title`, `slug`, `seoTitle` ≤200; `summary` ≤1000; `seoDescription` ≤500; `sourceUrl` ≤2000; `tagIds` ≤20, mỗi ID ≤64; `type`, `language` theo hằng; `contentMarkdown` không giới hạn ở đây (core đo byte) |
| `saveKnowledgeSchema` | `{ updatedAt: int ≥0, fields }` |
| `publishKnowledgeSchema` | `{ updatedAt, fields? }` |
| `versionSchema` | `{ updatedAt }` |
| `favoriteSchema` | `{ isFavorite: boolean }` |
| `categoryInputSchema` | `name` trim 1..100; `slug?` ≤100; `parentId` string hoặc null (mặc định null); `description` ≤500 mặc định `""`; `icon` ≤50 hoặc null (mặc định null) |
| `reorderSchema` | `{ ids: string[] }` 1..200 |
| `tagInputSchema` | `name` trim 1..50; `slug?` ≤50 |
| `publicListQuerySchema` | `type?`, `category?`, `tag: string[]` (≤10, mặc định `[]`), `language?`, `favorite?` (`"true"`/`"false"` thành boolean), `sort` (`published` mặc định, `updated`, `title`), `page` (int ≥1, mặc định 1), `pageSize` (1..50, mặc định 20); số nhận từ chuỗi |
| `adminListQuerySchema` | `status?`, `q?` ≤200, `page`, `pageSize` như trên |

Kiểu suy ra: `CategoryInput`, `TagInput`, `PublicListQuery`, `AdminListQuery`.

```ts
interface TagDto { id: string; name: string; slug: string }
interface CategoryDto { id: string; name: string; slug: string; parentId: string | null; description: string; icon: string | null; sortOrder: number }
interface KnowledgeSummary { id: string; title: string; slug: string; summary: string; type: KnowledgeType; language: ProgrammingLanguage | null; categoryId: string | null; tags: TagDto[]; isFavorite: boolean; updatedAt: number; publishedAt: number }
interface PublicKnowledge extends KnowledgeSummary { contentMarkdown: string; sourceUrl: string | null; seoTitle: string | null; seoDescription: string | null; createdAt: number }
interface AdminKnowledgeSummary { id: string; title: string; slug: string; type: KnowledgeType; status: KnowledgeStatus; hasDraft: boolean; isFavorite: boolean; updatedAt: number; publishedAt: number | null }
interface AdminKnowledge { id: string; status: KnowledgeStatus; isFavorite: boolean; hasDraft: boolean; createdAt: number; updatedAt: number; publishedAt: number | null; publishedSlug: string | null; fields: KnowledgeFields }
interface Page<T> { items: T[]; page: number; pageSize: number; total: number }
```

`AdminKnowledge.updatedAt` là phiên bản đang sửa (của bản nháp nếu có); `publishedSlug` là slug công khai hiện tại, null khi chưa publish.

- [ ] **Step 1: Viết test thất bại**

```ts
import { describe, expect, it } from "vitest";
import * as s from "./api";

const fields = { title: "T", slug: "t", summary: "", type: "hook", contentMarkdown: "", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null };

describe("api schema", () => {
  it("nhận field đầy đủ và bỏ key lạ", () => {
    expect(s.knowledgeFieldsSchema.parse({ ...fields, status: "published" })).toEqual(fields);
  });
  it.each([
    { title: "a".repeat(201) }, { type: "x" }, { language: "cobol" }, { tagIds: Array(21).fill("a") },
    { tagIds: "a" }, { summary: null }, { contentMarkdown: 1 },
  ])("từ chối %j", (patch) => {
    expect(s.knowledgeFieldsSchema.safeParse({ ...fields, ...patch }).success).toBe(false);
  });
  it("thiếu field thì từ chối", () => {
    const missing: Record<string, unknown> = { ...fields };
    delete missing.summary;
    expect(s.knowledgeFieldsSchema.safeParse(missing).success).toBe(false);
  });
  it.each([-1, 1.5, "1", undefined])("updatedAt %j bị từ chối", (updatedAt) => {
    expect(s.versionSchema.safeParse({ updatedAt }).success).toBe(false);
  });
  it("category có giá trị mặc định và trim tên", () => {
    expect(s.categoryInputSchema.parse({ name: " React " }))
      .toEqual({ name: "React", parentId: null, description: "", icon: null });
    expect(s.tagInputSchema.safeParse({ name: "   " }).success).toBe(false);
  });
  it("query public có mặc định và ép kiểu từ chuỗi", () => {
    expect(s.publicListQuerySchema.parse({})).toEqual({ tag: [], sort: "published", page: 1, pageSize: 20 });
    expect(s.publicListQuerySchema.parse({ page: "2", pageSize: "50", favorite: "false", tag: ["a"] }))
      .toMatchObject({ page: 2, pageSize: 50, favorite: false, tag: ["a"] });
  });
  it.each([{ page: "0" }, { pageSize: "51" }, { page: "x" }, { sort: "views" }, { favorite: "yes" }])(
    "query %j bị từ chối", (query) => {
      expect(s.publicListQuerySchema.safeParse(query).success).toBe(false);
    });
});
```

- [ ] **Step 2: Chạy để thấy fail** — `npx vitest run packages/shared`; Expected: FAIL, không tìm thấy `./api`.
- [ ] **Step 3: Cài đặt** — `npm install zod@^4.6 -w @devspace/shared`; `knowledgeFieldsSchema` khai báo `satisfies z.ZodType<KnowledgeFields>`; re-export từ `index.ts`.
- [ ] **Step 4: Kiểm tra** — `npm test; npm run lint; npm run typecheck`; Expected: PASS.
- [ ] **Step 5: Commit** — `git add packages/shared package-lock.json`; `feat(shared): add API schemas and response types`

---

### Task 2: Use case vòng đời bài (`core`)

**Files:**
- Create: `packages/core/src/{ports.ts,knowledgeUseCases.ts}`, `packages/core/test/memory.ts`
- Modify: `packages/core/src/{errors.ts,index.ts}`, `packages/core/tsconfig.json` (include `test`)
- Test: `packages/core/test/knowledgeUseCases.test.ts`

**Interfaces:**
- Consumes: `createKnowledge`, `saveKnowledge`, `publishKnowledge`, `unpublishKnowledge`, `discardDraft`, `currentUpdatedAt`, `Category`.
- Produces:

```ts
// errors.ts: thêm "not_found" và "slug_taken" vào DomainErrorCode
// ports.ts
interface Tag { id: string; name: string; slug: string }
interface KnowledgeRepository {
  get(id: string): Promise<KnowledgeState | null>;
  isSlugTaken(slug: string, exceptId: string | null): Promise<boolean>; // slug của item hoặc bản nháp khác
  insert(state: KnowledgeState): Promise<void>;
  // Ghi atomic, chỉ khi phiên bản đang lưu vẫn là expectedUpdatedAt; không thì ném "conflict".
  update(next: KnowledgeState, expectedUpdatedAt: number): Promise<void>;
  delete(id: string, expectedUpdatedAt: number): Promise<void>;
  setFavorite(id: string, isFavorite: boolean): Promise<void>;
}
interface CategoryRepository {
  list(): Promise<Category[]>;
  insert(category: Category): Promise<void>;
  update(category: Category): Promise<void>;
  delete(id: string): Promise<void>;
  usage(id: string): Promise<{ childCount: number; itemCount: number; draftCount: number }>;
  reorder(ids: string[]): Promise<void>; // sortOrder = vị trí trong ids
}
interface TagRepository {
  list(): Promise<Tag[]>;
  insert(tag: Tag): Promise<void>;
  update(tag: Tag): Promise<void>;
  delete(id: string): Promise<void>;
}
interface Repositories { knowledge: KnowledgeRepository; categories: CategoryRepository; tags: TagRepository }
interface Deps extends Repositories { now(): number; newId(): string }

// knowledgeUseCases.ts
knowledgeUseCases(deps: Deps): {
  get(id: string): Promise<KnowledgeState>;
  create(fields: KnowledgeFields): Promise<KnowledgeState>;
  save(id: string, fields: KnowledgeFields, expectedUpdatedAt: number): Promise<KnowledgeState>;
  publish(id: string, expectedUpdatedAt: number, fields?: KnowledgeFields): Promise<KnowledgeState>;
  unpublish(id: string, expectedUpdatedAt: number): Promise<KnowledgeState>;
  discardDraft(id: string, expectedUpdatedAt: number): Promise<KnowledgeState>;
  setFavorite(id: string, isFavorite: boolean): Promise<KnowledgeState>;
  remove(id: string, expectedUpdatedAt: number): Promise<void>;
}
```

Quy tắc:
- Không có bài: `not_found`.
- `create`, `save`: `tagIds` bỏ trùng; `categoryId` không tồn tại là `validation` field `categoryId`; tag không tồn tại là `validation` field `tagIds`; slug đã bị bài khác giữ là `slug_taken` field `slug`.
- `publish`, `unpublish`: tag không còn tồn tại bị loại khỏi kết quả (không lỗi); slug sắp thành slug của item được kiểm lại.
- `publish` có `fields`: lưu rồi publish, **một** lần `update`.
- `now` của mỗi lần ghi là `max(deps.now(), phiên bản hiện tại + 1)`, để phiên bản luôn tăng.

- [ ] **Step 1: Viết repository in-memory và test thất bại**

`test/memory.ts`:

```ts
import { currentUpdatedAt, DomainError, type Category, type Deps, type KnowledgeState, type Tag } from "../src";

export function memoryDeps() {
  const items = new Map<string, KnowledgeState>();
  const categories: Category[] = [];
  const tags: Tag[] = [];
  let ids = 0;
  let clock = 1000;
  const check = (id: string, expected: number) => {
    const state = items.get(id);
    if (!state || currentUpdatedAt(state) !== expected) throw new DomainError("conflict", "stale");
  };
  const replace = <T extends { id: string }>(list: T[], value: T) => { list[list.findIndex((x) => x.id === value.id)] = value; };
  const drop = <T extends { id: string }>(list: T[], id: string) => { list.splice(list.findIndex((x) => x.id === id), 1); };
  const deps: Deps = {
    now: () => clock,
    newId: () => `id${++ids}`,
    knowledge: {
      get: async (id) => structuredClone(items.get(id) ?? null),
      isSlugTaken: async (slug, except) => [...items.values()].some(
        (s) => s.item.id !== except && (s.item.slug === slug || s.draft?.fields.slug === slug)),
      insert: async (state) => { items.set(state.item.id, structuredClone(state)); },
      update: async (state, expected) => { check(state.item.id, expected); items.set(state.item.id, structuredClone(state)); },
      delete: async (id, expected) => { check(id, expected); items.delete(id); },
      setFavorite: async (id, isFavorite) => { items.get(id)!.item.isFavorite = isFavorite; },
    },
    categories: {
      list: async () => structuredClone(categories),
      insert: async (c) => { categories.push(c); },
      update: async (c) => { replace(categories, c); },
      delete: async (id) => { drop(categories, id); },
      usage: async (id) => ({
        childCount: categories.filter((c) => c.parentId === id).length,
        itemCount: [...items.values()].filter((s) => s.item.categoryId === id).length,
        draftCount: [...items.values()].filter((s) => s.draft?.fields.categoryId === id).length,
      }),
      reorder: async (order) => { for (const c of categories) { const i = order.indexOf(c.id); if (i >= 0) c.sortOrder = i; } },
    },
    tags: {
      list: async () => structuredClone(tags),
      insert: async (t) => { tags.push(t); },
      update: async (t) => { replace(tags, t); },
      delete: async (id) => { drop(tags, id); },
    },
  };
  return { deps, items, categories, tags, setClock: (value: number) => { clock = value; } };
}
```

`test/knowledgeUseCases.test.ts`:

```ts
import type { KnowledgeFields } from "@devspace/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { knowledgeUseCases } from "../src";
import { memoryDeps } from "./memory";

const fields = (patch: Partial<KnowledgeFields> = {}): KnowledgeFields => ({
  title: "Debounce", slug: "debounce", summary: "", type: "hook", contentMarkdown: "body", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null, ...patch,
});
let m: ReturnType<typeof memoryDeps>;
let use: ReturnType<typeof knowledgeUseCases>;
const rejects = (promise: Promise<unknown>, code: string, field?: string) =>
  expect(promise).rejects.toMatchObject({ code, ...(field ? { fields: { [field]: expect.any(String) } } : {}) });
const published = async (patch: Partial<KnowledgeFields> = {}) => {
  const created = await use.create(fields(patch));
  return use.publish(created.item.id, created.item.updatedAt);
};

beforeEach(() => {
  m = memoryDeps();
  m.tags.push({ id: "t1", name: "a", slug: "a" }, { id: "t2", name: "b", slug: "b" });
  use = knowledgeUseCases(m.deps);
});

describe("create và save", () => {
  it("tạo bài, bỏ tag trùng", async () => {
    const state = await use.create(fields({ tagIds: ["t1", "t1"] }));
    expect(state.item).toMatchObject({ id: "id1", status: "draft", tagIds: ["t1"], updatedAt: 1000 });
    expect(await use.get("id1")).toEqual(state);
  });
  it("tham chiếu không tồn tại là lỗi validation", async () => {
    await rejects(use.create(fields({ categoryId: "nope" })), "validation", "categoryId");
    await rejects(use.create(fields({ tagIds: ["nope"] })), "validation", "tagIds");
    expect(m.items.size).toBe(0);
  });
  it("slug trùng bài khác hoặc bản nháp khác", async () => {
    const first = await published();
    await use.save(first.item.id, fields({ slug: "next" }), first.item.updatedAt);
    await rejects(use.create(fields({ slug: "debounce" })), "slug_taken", "slug");
    await rejects(use.create(fields({ slug: "next" })), "slug_taken", "slug");
  });
  it("giữ slug của chính mình thì được", async () => {
    const state = await use.create(fields());
    await expect(use.save(state.item.id, fields({ title: "New" }), state.item.updatedAt)).resolves.toBeTruthy();
  });
  it("phiên bản luôn tăng khi đồng hồ không nhích", async () => {
    const a = await use.create(fields());
    const b = await use.save(a.item.id, fields(), a.item.updatedAt);
    expect(b.item.updatedAt).toBe(1001);
    await rejects(use.save(a.item.id, fields(), a.item.updatedAt), "conflict");
  });
  it("không tìm thấy bài", async () => {
    await rejects(use.get("x"), "not_found");
    await rejects(use.save("x", fields(), 1), "not_found");
    await rejects(use.remove("x", 1), "not_found");
    await rejects(use.setFavorite("x", true), "not_found");
  });
});

describe("vòng đời", () => {
  it("publish kèm fields chỉ ghi một lần", async () => {
    const state = await published();
    const update = vi.spyOn(m.deps.knowledge, "update");
    m.setClock(2000);
    const next = await use.publish(state.item.id, state.item.updatedAt, fields({ title: "New", slug: "new" }));
    expect(next).toMatchObject({ item: { title: "New", slug: "new", updatedAt: 2000 }, draft: null });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0]![1]).toBe(state.item.updatedAt);
  });
  it("publish và unpublish bỏ qua tag đã xóa", async () => {
    const state = await published({ tagIds: ["t1"] });
    const saved = await use.save(state.item.id, fields({ tagIds: ["t1", "t2"] }), state.item.updatedAt);
    await m.deps.tags.delete("t2");
    const version = saved.draft!.updatedAt;
    expect((await use.publish(state.item.id, version)).item.tagIds).toEqual(["t1"]);
    const other = await published({ slug: "o", tagIds: ["t1"] });
    await m.deps.tags.delete("t1");
    expect((await use.unpublish(other.item.id, other.item.updatedAt)).item.tagIds).toEqual([]);
  });
  it("publish kiểm lại slug của bản nháp", async () => {
    const state = await published();
    const saved = await use.save(state.item.id, fields({ slug: "later" }), state.item.updatedAt);
    m.items.set("intruder", structuredClone({ item: { ...state.item, id: "intruder", slug: "later" }, draft: null }));
    await rejects(use.publish(state.item.id, saved.draft!.updatedAt), "slug_taken", "slug");
  });
  it("discard, favorite, remove", async () => {
    const state = await published();
    const saved = await use.save(state.item.id, fields({ title: "New" }), state.item.updatedAt);
    expect((await use.setFavorite(state.item.id, true)).draft?.updatedAt).toBe(saved.draft!.updatedAt);
    await rejects(use.remove(state.item.id, state.item.updatedAt), "conflict");
    expect((await use.discardDraft(state.item.id, saved.draft!.updatedAt)).draft).toBeNull();
    await use.remove(state.item.id, state.item.updatedAt);
    expect(m.items.size).toBe(0);
  });
});
```

- [ ] **Step 2: Chạy để thấy fail** — `npx vitest run packages/core`; Expected: FAIL, thiếu `knowledgeUseCases`.
- [ ] **Step 3: Cài đặt `ports.ts`, `knowledgeUseCases.ts`.** Use case gọi hàm domain rồi ghi qua repository với đúng `expectedUpdatedAt` client gửi.
- [ ] **Step 4: Kiểm tra** — `npm test; npm run lint; npm run typecheck`; Expected: PASS.
- [ ] **Step 5: Commit** — `git add packages/core`; `feat(core): add knowledge use cases`

---

### Task 3: Use case category và tag (`core`)

**Files:**
- Create: `packages/core/src/taxonomyUseCases.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/taxonomyUseCases.test.ts`

**Interfaces:**
- Consumes: `Deps`, `assertValidParent`, `assertCategoryDeletable`, `slugify`, `CategoryInput`, `TagInput`.
- Produces:

```ts
categoryUseCases(deps: Pick<Deps, "categories" | "newId">): {
  create(input: CategoryInput): Promise<Category>;           // sortOrder = lớn nhất cùng parent + 1
  update(id: string, input: CategoryInput): Promise<Category>;
  remove(id: string): Promise<void>;
  reorder(ids: string[]): Promise<void>;                     // ID lạ hoặc lặp: validation field ids
}
tagUseCases(deps: Pick<Deps, "tags" | "newId">): {
  create(input: TagInput): Promise<Tag>;
  update(id: string, input: TagInput): Promise<Tag>;
  remove(id: string): Promise<void>;
}
```

`slug` trống thì sinh bằng `slugify(name)`; sinh ra rỗng hoặc slug gửi lên sai mẫu là `validation` field `slug`; trùng là `slug_taken`. Khi `update` mà không gửi `slug`, giữ slug cũ. ID không có là `not_found`.

- [ ] **Step 1: Viết test thất bại**

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { categoryUseCases, tagUseCases } from "../src";
import { memoryDeps } from "./memory";

let m: ReturnType<typeof memoryDeps>;
const base = { parentId: null, description: "", icon: null };
const cats = () => categoryUseCases(m.deps);
const tags = () => tagUseCases(m.deps);
beforeEach(() => { m = memoryDeps(); });

describe("category", () => {
  it("sinh slug từ tên tiếng Việt và xếp cuối trong parent", async () => {
    const a = await cats().create({ ...base, name: "Đồng bộ" });
    const b = await cats().create({ ...base, name: "B" });
    const child = await cats().create({ ...base, name: "C", parentId: a.id });
    expect([a.slug, a.sortOrder, b.sortOrder, child.sortOrder]).toEqual(["dong-bo", 0, 1, 0]);
  });
  it.each(["###", "日本語"])("tên %s không sinh được slug", async (name) => {
    await expect(cats().create({ ...base, name })).rejects.toMatchObject({ code: "validation" });
  });
  it("slug sai mẫu hoặc trùng", async () => {
    await cats().create({ ...base, name: "A" });
    await expect(cats().create({ ...base, name: "x", slug: "Bad Slug" })).rejects.toMatchObject({ code: "validation" });
    await expect(cats().create({ ...base, name: "x", slug: "a" })).rejects.toMatchObject({ code: "slug_taken" });
  });
  it("update giữ slug, chặn vòng", async () => {
    const a = await cats().create({ ...base, name: "A" });
    const b = await cats().create({ ...base, name: "B", parentId: a.id });
    expect((await cats().update(a.id, { ...base, name: "Renamed" })).slug).toBe("a");
    await expect(cats().update(a.id, { ...base, name: "A", parentId: b.id })).rejects.toMatchObject({ code: "category_cycle" });
  });
  it("không xóa category còn con", async () => {
    const a = await cats().create({ ...base, name: "A" });
    const b = await cats().create({ ...base, name: "B", parentId: a.id });
    await expect(cats().remove(a.id)).rejects.toMatchObject({ code: "category_in_use" });
    await cats().remove(b.id);
    await cats().remove(a.id);
    await expect(cats().remove(a.id)).rejects.toMatchObject({ code: "not_found" });
  });
  it("reorder kiểm ID", async () => {
    const a = await cats().create({ ...base, name: "A" });
    const b = await cats().create({ ...base, name: "B" });
    await cats().reorder([b.id, a.id]);
    expect(m.categories.map((c) => c.sortOrder)).toEqual([1, 0]);
    await expect(cats().reorder([a.id, a.id])).rejects.toMatchObject({ code: "validation" });
    await expect(cats().reorder(["nope"])).rejects.toMatchObject({ code: "validation" });
  });
});

describe("tag", () => {
  it("tạo, đổi tên, trùng, xóa", async () => {
    const tag = await tags().create({ name: "React" });
    expect(tag.slug).toBe("react");
    await expect(tags().create({ name: "react" })).rejects.toMatchObject({ code: "slug_taken" });
    expect(await tags().update(tag.id, { name: "ReactJS" })).toMatchObject({ name: "ReactJS", slug: "react" });
    await tags().remove(tag.id);
    await expect(tags().update(tag.id, { name: "x" })).rejects.toMatchObject({ code: "not_found" });
  });
});
```

- [ ] **Step 2: Chạy để thấy fail** — `npx vitest run packages/core/test/taxonomyUseCases.test.ts`; Expected: FAIL, thiếu export.
- [ ] **Step 3: Cài đặt** `taxonomyUseCases.ts`.
- [ ] **Step 4: Kiểm tra** — `npm test; npm run lint; npm run typecheck`; Expected: PASS.
- [ ] **Step 5: Commit** — `git add packages/core`; `feat(core): add category and tag use cases`

---

### Task 4: Ánh xạ lỗi, kiểm input, route category và tag

**Files:**
- Create: `apps/worker/src/repos/taxonomy.ts`, `apps/worker/src/http/validate.ts`, `apps/worker/src/routes/adminTaxonomy.ts`, `apps/worker/src/services.ts`
- Modify: `apps/worker/src/{index.ts,http/errors.ts}`, `apps/worker/test/helpers.ts`
- Test: `apps/worker/test/adminTaxonomy.test.ts`

**Interfaces:**
- Consumes: Task 1–3.
- Produces:
  - `apiError(c, status, code, message, fields?)` nhận thêm 409, 413
  - `app.onError`: `DomainError` thành response theo bảng dưới; lỗi khác giữ 500 như cũ

| `code` | status |
|---|---|
| `validation`, `category_cycle`, `category_depth` | 400 |
| `not_found` | 404 |
| `conflict`, `slug_taken`, `category_in_use` | 409 |
| `content_too_large` | 413 |

  - `readJson<T>(c: Context, schema: z.ZodType<T>): Promise<T>`: JSON hỏng hoặc sai schema ném `DomainError("validation", "Invalid request", fields)`, key của `fields` là path Zod nối bằng `.`
  - `parseQuery<T>(schema: z.ZodType<T>, value: unknown): T`: cùng lỗi
  - Giới hạn body cho `/api/*`: `bodyLimit` của Hono, `768 * 1024`, trả 413 `content_too_large`, đứng sau `requireOwner`
  - `services(env: Env)` trả `{ categories, tags }` là hai bộ use case ghép với repository D1 và `crypto.randomUUID`
  - Test: `admin(method: string, path: string, body?: unknown): Promise<Response>` trong `helpers.ts`: tạo session, gửi cookie và `Origin`; `body` dạng chuỗi gửi nguyên, còn lại `JSON.stringify`; path tính từ `/api/v1/admin`
  - Route: `POST /categories` (201), `PATCH /categories/:id`, `DELETE /categories/:id` (204), `PUT /categories/reorder` (204), `POST /tags` (201), `PATCH /tags/:id`, `DELETE /tags/:id` (204); `:id` không được bắt chữ `reorder`

- [ ] **Step 1: Viết test thất bại**

Thêm vào `helpers.ts`:

```ts
// Storage persists between tests of a file. RESTRICT on categories is checked row by row,
// so detach children before deleting.
export const reset = () => env.DB.batch([
  "DELETE FROM knowledge_items", "UPDATE categories SET parent_id = NULL", "DELETE FROM categories",
  "DELETE FROM tags", "DELETE FROM sessions",
].map((sql) => env.DB.prepare(sql)));

export async function admin(method: string, path: string, body?: unknown) {
  const token = await createSession(env.DB, Date.now());
  return call(`/api/v1/admin${path}`, {
    method,
    headers: { Origin: ORIGIN, Cookie: `__Host-session=${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}
```

`adminTaxonomy.test.ts`:

```ts
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { admin, reset } from "./helpers";

type Row = { id: string; slug: string; sortOrder: number };
const created = async (path: string, body: unknown) => {
  const res = await admin("POST", path, body);
  expect(res.status).toBe(201);
  return (await res.json()) as Row;
};
const code = async (res: Response) => [res.status, ((await res.json()) as { error: { code: string } }).error.code];

beforeEach(async () => { await reset(); });

describe("category", () => {
  it("tạo, sửa, sắp xếp, xóa", async () => {
    const a = await created("/categories", { name: "Alpha" });
    const b = await created("/categories", { name: "Beta" });
    expect([a.slug, a.sortOrder, b.sortOrder]).toEqual(["alpha", 0, 1]);
    expect((await admin("PATCH", `/categories/${a.id}`, { name: "Alpha 2", description: "d" })).status).toBe(200);
    expect((await admin("PUT", "/categories/reorder", { ids: [b.id, a.id] })).status).toBe(204);
    const rows = await env.DB.prepare("SELECT id FROM categories ORDER BY sort_order").all();
    expect(rows.results.map((r) => r.id)).toEqual([b.id, a.id]);
    expect((await admin("DELETE", `/categories/${a.id}`)).status).toBe(204);
    expect(await code(await admin("DELETE", `/categories/${a.id}`))).toEqual([404, "not_found"]);
  });
  it("ánh xạ lỗi domain", async () => {
    const a = await created("/categories", { name: "A" });
    const b = await created("/categories", { name: "B", parentId: a.id });
    expect(await code(await admin("DELETE", `/categories/${a.id}`))).toEqual([409, "category_in_use"]);
    expect(await code(await admin("PATCH", `/categories/${a.id}`, { name: "A", parentId: b.id }))).toEqual([400, "category_cycle"]);
    expect(await code(await admin("POST", "/categories", { name: "a" }))).toEqual([409, "slug_taken"]);
    expect(await code(await admin("POST", "/categories", { name: "x", parentId: "nope" }))).toEqual([400, "validation"]);
  });
  it("category chỉ còn bản nháp tham chiếu không xóa được", async () => {
    const a = await created("/categories", { name: "A" });
    await env.DB.prepare("INSERT INTO knowledge_items (id,title,slug,type,created_at,updated_at) VALUES ('k','t','k','note',1,1)").run();
    await env.DB.prepare("INSERT INTO knowledge_drafts (knowledge_id,payload,updated_at) VALUES ('k',?,2)")
      .bind(JSON.stringify({ categoryId: a.id, slug: "k" })).run();
    expect(await code(await admin("DELETE", `/categories/${a.id}`))).toEqual([409, "category_in_use"]);
  });
});

describe("tag và input", () => {
  it("tạo, đổi tên, xóa", async () => {
    const tag = await created("/tags", { name: "React" });
    expect((await admin("PATCH", `/tags/${tag.id}`, { name: "ReactJS" })).status).toBe(200);
    expect((await admin("DELETE", `/tags/${tag.id}`)).status).toBe(204);
  });
  it.each(["not json", "", "null", "[]", JSON.stringify({ name: 1 })])("body %j trả 400 JSON", async (body) => {
    expect(await code(await admin("POST", "/tags", body))).toEqual([400, "validation"]);
  });
  it("báo field sai", async () => {
    const res = await admin("POST", "/tags", {});
    expect(await res.json()).toMatchObject({ error: { code: "validation", fields: { name: expect.any(String) } } });
  });
  it("body quá lớn trả 413", async () => {
    expect(await code(await admin("POST", "/tags", { name: "a".repeat(800_000) }))).toEqual([413, "content_too_large"]);
  });
});
```

- [ ] **Step 2: Chạy để thấy fail** — `npm run build; npx vitest run apps/worker/test/adminTaxonomy.test.ts`; Expected: FAIL, route trả 404.
- [ ] **Step 3: Cài đặt.** Xóa tag dựa vào `ON DELETE CASCADE`. `usage` là một câu `SELECT` ba subquery, `draftCount` dùng `json_extract(payload, '$.categoryId')`. `reorder` là một câu `UPDATE` dùng `json_each`. Vi phạm unique `categories.slug`, `tags.slug` ném `slug_taken`.
- [ ] **Step 4: Kiểm tra** — `npm test; npm run lint; npm run typecheck`; Expected: PASS.
- [ ] **Step 5: Commit** — `git add apps/worker`; `feat(worker): add category and tag admin API`

---

### Task 5: Ghi bài và route admin knowledge

**Files:**
- Create: `apps/worker/src/routes/adminKnowledge.ts`, `apps/worker/src/repos/{knowledge,knowledgeQueries}.ts`
- Modify: `apps/worker/src/{services.ts,index.ts}`
- Test: `apps/worker/test/adminKnowledge.test.ts`

**Interfaces:**
- Consumes: `services`, `readJson`, `parseQuery`, `admin`.
- Produces:
  - `repos/knowledge.ts` cài đủ `KnowledgeRepository`
  - `repositories(db: D1Database): Repositories` (export từ `services.ts`); `services(env)` trả thêm `knowledge` (use case, `now: Date.now`)
  - `listAdminKnowledge(db: D1Database, query: AdminListQuery): Promise<Page<AdminKnowledgeSummary>>`
  - `toAdminKnowledge(state: KnowledgeState): AdminKnowledge`

| Route | Body | Trả |
|---|---|---|
| `GET /knowledge` | query | `Page<AdminKnowledgeSummary>` |
| `GET /knowledge/:id` | | `AdminKnowledge` |
| `POST /knowledge` | fields | 201 `AdminKnowledge` |
| `PATCH /knowledge/:id` | `saveKnowledgeSchema` | `AdminKnowledge` |
| `DELETE /knowledge/:id` | `versionSchema` | 204 |
| `POST /knowledge/:id/publish` | `publishKnowledgeSchema` | `AdminKnowledge` |
| `POST /knowledge/:id/unpublish` | `versionSchema` | `AdminKnowledge` |
| `DELETE /knowledge/:id/draft` | `versionSchema` | `AdminKnowledge` |
| `PUT /knowledge/:id/favorite` | `favoriteSchema` | `AdminKnowledge` |

Ghi:
- `update` và `delete` chạy trong một `db.batch`, câu đầu là guard:

```sql
SELECT json(CASE WHEN EXISTS (
  SELECT 1 FROM knowledge_items i LEFT JOIN knowledge_drafts d ON d.knowledge_id = i.id
  WHERE i.id = ?1 AND coalesce(d.updated_at, i.updated_at) = ?2
) THEN '1' ELSE 'stale' END)
```

  Phiên bản cũ làm `json('stale')` ném lỗi "malformed JSON" và hủy cả batch; repository đổi lỗi đó thành `DomainError("conflict")`.
- `insert`, `update`: upsert item, thay toàn bộ dòng `knowledge_tags` (insert bằng `json_each`), upsert hoặc xóa dòng draft.
- Vi phạm unique `knowledge_items.slug` ném `slug_taken`.

Danh sách admin: một dòng mỗi bài, `title`, `slug`, `type`, `updatedAt` lấy từ bản nháp nếu có; sắp theo `updatedAt` giảm dần rồi `id`; `q` so bằng `foldText(title).includes(foldText(q))` trong Worker, lọc xong mới phân trang.

- [ ] **Step 1: Viết test thất bại**

```ts
import { env } from "cloudflare:workers";
import type { AdminKnowledge, KnowledgeFields } from "@devspace/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { repositories } from "../src/services";
import { admin, reset } from "./helpers";

const fields = (patch: Partial<KnowledgeFields> = {}): KnowledgeFields => ({
  title: "Debounce", slug: "debounce", summary: "", type: "hook", contentMarkdown: "body", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null, ...patch,
});
const ok = async (res: Response, status = 200) => {
  expect(res.status).toBe(status);
  return (await res.json()) as AdminKnowledge;
};
const error = async (res: Response) => [res.status, ((await res.json()) as { error: { code: string } }).error.code];
const create = async (patch: Partial<KnowledgeFields> = {}) => ok(await admin("POST", "/knowledge", fields(patch)), 201);
const publish = async (k: AdminKnowledge) => ok(await admin("POST", `/knowledge/${k.id}/publish`, { updatedAt: k.updatedAt }));
const save = (k: AdminKnowledge, patch: Partial<KnowledgeFields>) =>
  admin("PATCH", `/knowledge/${k.id}`, { updatedAt: k.updatedAt, fields: fields(patch) });
const dump = async () => Promise.all(["knowledge_items", "knowledge_tags", "knowledge_drafts"].map(
  async (t) => (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results));

beforeEach(async () => {
  await reset();
  await env.DB.prepare("INSERT INTO tags (id,name,slug) VALUES ('t1','a','a'),('t2','b','b')").run();
});

describe("vòng đời qua API", () => {
  it("tạo, đọc, publish, sửa thành bản nháp, discard", async () => {
    const created = await create({ tagIds: ["t1"] });
    expect(created).toMatchObject({ status: "draft", hasDraft: false, publishedSlug: null, fields: { tagIds: ["t1"] } });
    expect(await ok(await admin("GET", `/knowledge/${created.id}`))).toEqual(created);
    const live = await publish(created);
    expect(live).toMatchObject({ status: "published", publishedSlug: "debounce" });
    const edited = await ok(await save(live, { title: "New", slug: "new", tagIds: ["t2"] }));
    expect(edited).toMatchObject({ hasDraft: true, publishedSlug: "debounce", fields: { title: "New", tagIds: ["t2"] } });
    expect((await env.DB.prepare("SELECT title FROM knowledge_items").first())?.title).toBe("Debounce");
    const back = await ok(await admin("DELETE", `/knowledge/${created.id}/draft`, { updatedAt: edited.updatedAt }));
    expect(back).toMatchObject({ hasDraft: false, fields: { title: "Debounce", tagIds: ["t1"] } });
  });
  it("publish kèm fields, unpublish, favorite, xóa", async () => {
    const live = await publish(await create());
    const next = await ok(await admin("POST", `/knowledge/${live.id}/publish`, { updatedAt: live.updatedAt, fields: fields({ title: "V2", tagIds: ["t2"] }) }));
    expect(next.fields).toMatchObject({ title: "V2", tagIds: ["t2"] });
    const fav = await ok(await admin("PUT", `/knowledge/${live.id}/favorite`, { isFavorite: true }));
    expect(fav).toMatchObject({ isFavorite: true, updatedAt: next.updatedAt });
    const off = await ok(await admin("POST", `/knowledge/${live.id}/unpublish`, { updatedAt: fav.updatedAt }));
    expect(off).toMatchObject({ status: "draft", publishedSlug: null });
    expect((await admin("DELETE", `/knowledge/${live.id}`, { updatedAt: off.updatedAt })).status).toBe(204);
    expect(await dump()).toEqual([[], [], []]);
  });
  it("tag bị xóa trong bản nháp không chặn publish", async () => {
    const live = await publish(await create());
    const edited = await ok(await save(live, { tagIds: ["t1", "t2"] }));
    await admin("DELETE", "/tags/t2");
    expect((await publish(edited)).fields.tagIds).toEqual(["t1"]);
  });
});

describe("chống ghi đè và lỗi", () => {
  it("request dựa trên phiên bản cũ bị 409 và không đổi gì", async () => {
    const live = await publish(await create({ tagIds: ["t1"] }));
    await ok(await save(live, { title: "First" }));
    const before = await dump();
    for (const res of [
      await save(live, { title: "Second", tagIds: ["t2"] }),
      await admin("POST", `/knowledge/${live.id}/publish`, { updatedAt: live.updatedAt }),
      await admin("POST", `/knowledge/${live.id}/unpublish`, { updatedAt: live.updatedAt }),
      await admin("DELETE", `/knowledge/${live.id}/draft`, { updatedAt: live.updatedAt }),
      await admin("DELETE", `/knowledge/${live.id}`, { updatedAt: live.updatedAt }),
    ]) expect(await error(res)).toEqual([409, "conflict"]);
    expect(await dump()).toEqual(before);
  });
  it("guard của repository chặn cả khi phiên bản đổi sau lúc đọc", async () => {
    const created = await create({ tagIds: ["t1"] });
    const repo = repositories(env.DB).knowledge;
    const state = (await repo.get(created.id))!;
    await ok(await save(created, { title: "Other tab" }));
    const before = await dump();
    const stale = { item: { ...state.item, title: "Lost", tagIds: ["t2"] }, draft: null };
    await expect(repo.update(stale, created.updatedAt)).rejects.toMatchObject({ code: "conflict" });
    await expect(repo.delete(created.id, created.updatedAt)).rejects.toMatchObject({ code: "conflict" });
    expect(await dump()).toEqual(before);
  });
  it("slug trùng bài và bản nháp khác", async () => {
    const live = await publish(await create());
    await ok(await save(live, { slug: "reserved" }));
    for (const slug of ["debounce", "reserved"]) {
      expect(await error(await admin("POST", "/knowledge", fields({ slug })))).toEqual([409, "slug_taken"]);
    }
  });
  it("lỗi input", async () => {
    expect(await error(await admin("POST", "/knowledge", fields({ categoryId: "nope" })))).toEqual([400, "validation"]);
    expect(await error(await admin("POST", "/knowledge", fields({ tagIds: ["nope"] })))).toEqual([400, "validation"]);
    expect(await error(await admin("POST", "/knowledge", fields({ sourceUrl: "javascript:alert(1)" })))).toEqual([400, "validation"]);
    expect(await error(await admin("POST", "/knowledge", fields({ contentMarkdown: "ệ".repeat(34134) })))).toEqual([413, "content_too_large"]);
    expect(await error(await admin("POST", "/knowledge", "{"))).toEqual([400, "validation"]);
    expect(await error(await admin("GET", "/knowledge/nope"))).toEqual([404, "not_found"]);
    expect(await error(await admin("GET", "/knowledge?page=0"))).toEqual([400, "validation"]);
  });
});

describe("danh sách admin", () => {
  it("lọc status, tìm không dấu theo title đang sửa, phân trang", async () => {
    await create({ title: "Đóng gói", slug: "dong-goi" });
    const live = await publish(await create({ title: "Old", slug: "old" }));
    await ok(await save(live, { title: "Đồng bộ", slug: "old" }));
    const list = async (query: string) => (await admin("GET", `/knowledge${query}`)).json() as Promise<{ items: { title: string; hasDraft: boolean }[]; total: number }>;
    expect((await list("")).items.map((i) => [i.title, i.hasDraft])).toEqual([["Đồng bộ", true], ["Đóng gói", false]]);
    expect((await list("?q=dong")).total).toBe(2);
    expect((await list("?q=DONG%20GOI")).items.map((i) => i.title)).toEqual(["Đóng gói"]);
    expect((await list("?status=published")).total).toBe(1);
    expect(await list("?pageSize=1&page=2")).toMatchObject({ total: 2, items: [{ title: "Đóng gói" }] });
    expect((await list("?page=9")).items).toEqual([]);
  });
});
```

- [ ] **Step 2: Chạy để thấy fail** — `npx vitest run apps/worker/test/adminKnowledge.test.ts`; Expected: FAIL, route trả 404.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Kiểm tra** — `npm test; npm run lint; npm run typecheck`; Expected: PASS.
- [ ] **Step 5: Commit** — `git add apps/worker`; `feat(worker): add knowledge admin API`

---

### Task 6: API public, README

**Files:**
- Create: `apps/worker/src/routes/public.ts`
- Modify: `apps/worker/src/repos/knowledgeQueries.ts`, `apps/worker/src/index.ts`, `README.md`
- Test: `apps/worker/test/public.test.ts`

**Interfaces:**
- Produces:
  - `listPublicKnowledge(db: D1Database, query: PublicListQuery): Promise<Page<KnowledgeSummary>>`
  - `getPublicKnowledge(db: D1Database, slug: string): Promise<PublicKnowledge | null>`
  - `GET /api/v1/knowledge`, `GET /api/v1/knowledge/:slug`, `GET /api/v1/categories` (`CategoryDto[]` theo `sortOrder` rồi `name`), `GET /api/v1/tags` (`TagDto[]` theo `name`)
  - Response 200 có `Cache-Control: public, max-age=60`; lỗi không có header này

Filter: `category` là slug, gồm cả mọi cấp con, slug lạ cho danh sách rỗng; `tag` lặp lại, bài phải có đủ (slug trùng tính một); `sort`: `published` và `updated` giảm dần, `title` tăng dần theo `Intl.Collator("vi")` trong Worker; mọi kiểu lấy `id` làm tiêu chí phụ. Chỉ đọc bảng `knowledge_drafts` ở code admin.

- [ ] **Step 1: Viết test thất bại**

```ts
import { env } from "cloudflare:workers";
import type { Page, KnowledgeSummary } from "@devspace/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { call, reset } from "./helpers";

const run = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args).run();
const item = (id: string, patch: Record<string, unknown> = {}) => {
  const row = { id, title: id, slug: id, summary: "", type: "note", content_markdown: "secret-body", language: null,
    category_id: null, status: "published", is_favorite: 0, created_at: 1, updated_at: 1, published_at: 1, ...patch };
  const keys = Object.keys(row);
  return run(`INSERT INTO knowledge_items (${keys}) VALUES (${keys.map(() => "?")})`, ...Object.values(row));
};
const list = async (query = "") => (await (await call(`/api/v1/knowledge${query}`)).json()) as Page<KnowledgeSummary>;
const slugs = async (query = "") => (await list(query)).items.map((i) => i.slug);

beforeEach(async () => {
  await reset();
  await run("INSERT INTO categories (id,name,slug,parent_id) VALUES ('c1','Web','web',NULL)");
  await run("INSERT INTO categories (id,name,slug,parent_id) VALUES ('c2','React','react','c1')");
  await run("INSERT INTO tags (id,name,slug) VALUES ('t1','Hooks','hooks'),('t2','Async','async')");
  await item("zeta", { title: "Zeta", published_at: 30, updated_at: 30, category_id: "c1" });
  await item("dong", { title: "Đồng bộ", published_at: 20, updated_at: 40, category_id: "c2", language: "typescript", is_favorite: 1, type: "hook" });
  await item("an", { title: "An toàn", published_at: 10, updated_at: 10 });
  await item("hidden", { status: "draft", published_at: null, category_id: "c1", is_favorite: 1 });
  await run("INSERT INTO knowledge_tags (knowledge_id,tag_id) VALUES ('zeta','t1'),('dong','t1'),('dong','t2'),('hidden','t1')");
  await run("INSERT INTO knowledge_drafts (knowledge_id,payload,updated_at) VALUES ('an',?,99)",
    JSON.stringify({ title: "DRAFT TITLE", slug: "draft-slug", categoryId: "c2", tagIds: ["t2"], contentMarkdown: "draft-body" }));
});

describe("danh sách public", () => {
  it("chỉ bài published, không kèm nội dung, mới publish trước", async () => {
    const page = await list();
    expect(page).toMatchObject({ page: 1, pageSize: 20, total: 3 });
    expect(page.items.map((i) => i.slug)).toEqual(["zeta", "dong", "an"]);
    expect(JSON.stringify(page)).not.toMatch(/secret-body|DRAFT|draft-/);
    expect(page.items[1]!.tags.map((t) => t.slug).sort()).toEqual(["async", "hooks"]);
  });
  it.each([
    ["?sort=updated", ["dong", "zeta", "an"]],
    ["?sort=title", ["an", "dong", "zeta"]],
    ["?type=hook", ["dong"]],
    ["?language=typescript", ["dong"]],
    ["?favorite=true", ["dong"]],
    ["?category=web", ["zeta", "dong"]],
    ["?category=react", ["dong"]],
    ["?category=nope", []],
    ["?tag=hooks", ["zeta", "dong"]],
    ["?tag=hooks&tag=async", ["dong"]],
    ["?tag=hooks&tag=hooks", ["zeta", "dong"]],
    ["?tag=async&category=web&favorite=true", ["dong"]],
    ["?pageSize=2&page=2", ["an"]],
    ["?q=anything", ["zeta", "dong", "an"]],
  ])("%s", async (query, expected) => {
    expect(await slugs(query)).toEqual(expected);
  });
  it("total tính sau filter, query sai trả 400", async () => {
    expect((await list("?tag=hooks&pageSize=1")).total).toBe(2);
    expect((await call("/api/v1/knowledge?pageSize=1000")).status).toBe(400);
  });
});

describe("chi tiết và taxonomy", () => {
  it("trả nội dung đã publish, không phải bản nháp", async () => {
    const body = await (await call("/api/v1/knowledge/an")).json();
    expect(body).toMatchObject({ title: "An toàn", contentMarkdown: "secret-body", categoryId: null, tags: [] });
  });
  it.each(["hidden", "draft-slug", "nope"])("%s trả 404 giống nhau", async (slug) => {
    const res = await call(`/api/v1/knowledge/${slug}`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "not_found", message: "Not found" } });
    expect(res.headers.get("cache-control")).toBeNull();
  });
  it("cache 60 giây cho response thành công, không cần đăng nhập", async () => {
    for (const path of ["/knowledge", "/knowledge/an", "/categories", "/tags"]) {
      const res = await call(`/api/v1${path}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    }
    expect(((await (await call("/api/v1/tags")).json()) as { name: string }[]).map((t) => t.name)).toEqual(["Async", "Hooks"]);
  });
});
```

- [ ] **Step 2: Chạy để thấy fail** — `npx vitest run apps/worker/test/public.test.ts`; Expected: FAIL, route trả 404.
- [ ] **Step 3: Cài đặt.** Route public mount trước catch-all `/api/*`; `tag` đọc bằng `c.req.queries("tag")`. Mỗi request chỉ vài query: item, rồi tag của cả trang bằng một câu dùng `json_each`.
- [ ] **Step 4: Kiểm tra** — `npm test; npm run lint; npm run typecheck`; Expected: PASS.
- [ ] **Step 5: README** — dòng trạng thái thành giai đoạn 4a/8 (API kiến thức; giao diện quản lý ở 4b); thêm bảng endpoint public và ghi rằng admin cần session và header `Origin`.
- [ ] **Step 6: Commit** — `git add apps/worker README.md`; `feat(worker): add public knowledge API`
- [ ] **Step 7: Kiểm tra trên Worker thật** — `npm run db:migrate:local -w @devspace/worker; npm run build`, chạy `npm run dev:worker` ở chế độ nền. `curl.exe -i http://localhost:8787/api/v1/knowledge` trả 200 `{"items":[],"page":1,"pageSize":20,"total":0}` kèm header cache; `curl.exe -i http://localhost:8787/api/v1/admin/knowledge` trả 401. Dừng tiến trình.

---

## Để lại cho plan sau

| Nội dung | Giai đoạn |
|---|---|
| Trang admin (dashboard, danh sách, editor tạm bằng textarea tự sinh slug từ title bằng `slugify`, category, tag), trang danh sách và trang đọc, `/favorites`, sidebar con, breadcrumb category, TanStack Query, shadcn/ui, xử lý 401 và 409 ở giao diện, cảnh báo rời trang | 4b |
| Renderer Markdown, highlight, TOC, CodeMirror | 5 |
| `q` public, FTS cập nhật khi publish, unpublish, xóa; reindex; §11 SEO; `X-Robots-Tag` | 6 |
| Đo CPU với bài 100 KB trên bản deploy | 8 |
