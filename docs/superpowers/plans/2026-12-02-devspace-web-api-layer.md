# DevSpace Web API Layer Implementation Plan (refactor `apps/web`)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mọi lời gọi API của web đi qua một tầng: `httpClient` (timeout, retry, hủy request) → `services` (hàm có kiểu) → `queries`/hook; đường dẫn khai báo một chỗ; `queryKey` theo key factory và `queryOptions`.

**Architecture:** `apps/web/src/api/` gồm `httpClient.ts` (thay `client.ts`), `endpoints.ts`, `services/*`, `queryKeys.ts`, `queries.ts`. Component và hook không còn viết đường dẫn hay gọi `fetch`. Hành vi quan sát được không đổi (đường dẫn, body, thông báo lỗi), trừ: `GET` được tự retry khi lỗi mạng/timeout/502/503/504/429, và request của query bị hủy khi query đổi hoặc bị bỏ.

**Tech Stack:** React 19.3, TanStack Query 5, TypeScript ~6.0.3, Vitest 4.1 + Testing Library (jsdom).

**Nguồn yêu cầu:** nhận xét code review của owner (4 mục) và phương án đã được duyệt trong hội thoại; không có spec riêng.

## Global Constraints

- Chỉ sửa `apps/web` (và README nếu cần). API, Worker, `shared` không đổi. Không dependency mới.
- Tên module HTTP là `httpClient` (hàm `request`). Không dùng thư viện ngoài (`ky`, `axios`): mặc định của chúng retry `PUT`/`DELETE`, không an toàn với kiểm tra phiên bản `updatedAt`.
- **Chỉ `GET`/`HEAD` được retry**, tối đa `httpConfig.retryDelaysMs.length` lần (mặc định `[300, 900]`), chỉ với lỗi mạng, timeout, 429, 502, 503, 504. `POST`/`PATCH`/`PUT`/`DELETE` không bao giờ retry. QueryClient giữ `retry: false` (retry chỉ ở một nơi).
- Timeout mỗi lần gọi: đọc `15_000` ms, ghi `30_000` ms (`httpConfig.readTimeoutMs`, `writeTimeoutMs`). Timeout báo `ApiError(0, "timeout", …)`; mất mạng vẫn là `ApiError(0, "network", …)`; người gọi tự hủy thì ném lại `signal.reason`, không bọc.
- `ApiError`, thông báo lỗi và `ErrorNotice` không đổi. Request vẫn đi tới `/api/v1/<path>`.
- Trong test, `test/setup.ts` đặt `httpConfig.retryDelaysMs = []` để không chờ và không nhân đôi request.
- Service là hàm thường, không phải class. Service không import React hay module trong `modules/`.
- Query key: object tham số đã chuẩn hóa, không dùng chuỗi query-string; mỗi nhóm có key gốc (`public`, `admin`, `taxonomy`); `signal` của TanStack được truyền xuống service.
- Dùng được bằng bàn phím, tiếng Anh cho giao diện, tên test và README tiếng Việt. Không đọc hay ghi `.dev.vars`.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. Ghi (`PATCH`, `PUT`, `DELETE`, `POST`) gặp lỗi mạng hoặc 503: đúng một request, không retry; ghi thành công rồi mất phản hồi không sinh 409 giả. Test ở Task 1.
2. Người gọi hủy (gõ tiếp trong palette, rời trang) trong lúc chờ retry hoặc đang fetch: dừng ngay, không còn timer, không báo lỗi mạng, không retry tiếp. Test ở Task 1 và 3.
3. Timeout của lần thử này không làm hỏng lần thử sau; timeout khác lỗi mạng khác hủy. Test ở Task 1.
4. Hai query có cùng tham số nhưng thứ tự tag khác nhau dùng chung một cache entry; invalidate theo nhóm (`admin.lists()`, `taxonomy.categories()`) vẫn làm mới đúng. Test ở Task 3.
5. Không còn `fetch(` ngoài `httpClient.ts` và không còn chuỗi `/api/v1` hay đường dẫn API viết tay ngoài `endpoints.ts`. Test kiến trúc ở Task 4.

## Quyết định của plan

| Quyết định | Lý do |
|---|---|
| `client.ts` đổi thành `httpClient.ts`; giữ `client.ts` làm re-export mỏng tới hết Task 3, xóa ở Task 4 | Chuyển từng module mà suite luôn xanh |
| `retryDelaysMs` là đối tượng cấu hình xuất ra (`httpConfig`), không phải tham số từng lời gọi | Test đặt một chỗ; không ai phải nhớ truyền |
| Retry 502/503/504/429, không retry 500 | 500 thường là lỗi cố định; thử lại chỉ chậm hơn |
| Admin ghi xong chưa invalidate cache public | Ngoài yêu cầu và đổi hành vi; ghi lại như việc có thể làm sau |
| `endpoints` chưa đưa vào `@devspace/shared` | Worker khai báo route bằng Hono; chưa có gì để chia sẻ |

## Cấu trúc file (trong `apps/web`)

| File | Trách nhiệm |
|---|---|
| `src/api/httpClient.ts` (mới) | `ApiError`, `request`, `httpConfig` |
| `src/api/endpoints.ts` (mới) | Đường dẫn API, URL đăng nhập |
| `src/api/services/{auth,knowledge,admin,taxonomy}.ts` (mới) | Hàm gọi API có kiểu |
| `src/api/queryKeys.ts`, `src/api/queries.ts` (mới) | Key factory; `queryOptions` |
| `src/api/client.ts` | Re-export tạm, xóa ở Task 4 |
| `src/modules/**`, `src/pages/HomePage.tsx` | Đổi sang services và queries |
| `test/{httpClient,services,queryKeys,architecture}.test.ts(x)`, `test/setup.ts` | Test |

---

### Task 1: `httpClient`

**Files:**
- Create: `apps/web/src/api/httpClient.ts`
- Modify: `apps/web/src/api/client.ts` (thành `export { request as api, ApiError } from "./httpClient";`), `apps/web/test/setup.ts`
- Test: `apps/web/test/httpClient.test.tsx` (mới); `client.test.tsx` đổi import sang `httpClient`

**Interfaces:**
- Produces:
  - `class ApiError` (chuyển nguyên từ `client.ts`).
  - `httpConfig: { readTimeoutMs: number; writeTimeoutMs: number; retryDelaysMs: number[] }` (mặc định `15_000`, `30_000`, `[300, 900]`).
  - `request<T>(path: string, options?: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; cache?: RequestCache; signal?: AbortSignal }): Promise<T>`; `path` không có `/api/v1`; trả `undefined` cho 204; hành vi lỗi, JSON, header như `api()` hiện tại; thêm timeout, retry cho `GET` và hủy theo Global Constraints.

- [ ] **Step 1: Viết test lỗi** trong `httpClient.test.tsx`, đặt `httpConfig.retryDelaysMs = [1, 1]` và timeout nhỏ trong từng test, khôi phục sau mỗi test; stub `fetch` bằng `vi.stubGlobal`:
  - `it("GET lỗi mạng: thử lại rồi thành công")` (2 lần hỏng, lần 3 trả JSON → 3 request); `it("GET hết lần thử: ném lỗi cuối")`.
  - `it.each([429, 502, 503, 504])("GET %i được retry")`, `it.each([400, 401, 404, 409, 500])("GET %i không retry")`.
  - `it.each(["POST", "PATCH", "PUT", "DELETE"])("%s lỗi mạng hoặc 503: đúng một request")` (Review Focus 1).
  - `it("timeout: ApiError code timeout, status 0")` với `fetch` chỉ kết thúc khi `init.signal` abort; `it("timeout của lần đầu không làm hỏng lần retry")` (Review Focus 3); `it("ghi dùng writeTimeoutMs, đọc dùng readTimeoutMs")`.
  - `it("người gọi hủy khi đang fetch: ném reason, không retry, không phải ApiError")` và `it("hủy khi đang chờ giữa hai lần thử: dừng ngay")` (dùng `vi.getTimerCount()` bằng 0 sau khi hủy) (Review Focus 2).
  - `it("signal đã hủy sẵn: không gọi fetch")`.
  - Các case của `client.test.tsx` cũ (body JSON, 204, lỗi server giữ status/code, mất mạng, response không phải JSON) chuyển sang file này.
- [ ] **Step 2: Chạy** `npx vitest run apps/web/test/httpClient.test.tsx` — Expected: FAIL (không có module).
- [ ] **Step 3: Implement** `httpClient.ts`: mỗi lần thử tạo `AbortSignal.any([signal, AbortSignal.timeout(ms)])`; phân biệt hủy (người gọi) với timeout bằng cờ của từng signal; chờ giữa các lần thử bằng `setTimeout` có thể hủy; `client.ts` thành re-export; `setup.ts` đặt `httpConfig.retryDelaysMs = []` trong `beforeEach`.
- [ ] **Step 4: Chạy** `npx vitest run apps/web` — Expected: PASS toàn bộ.
- [ ] **Step 5: Commit** `feat(web): add httpClient with timeout, retry and abort`.

---

### Task 2: `endpoints`, services và `AuthProvider`

**Files:**
- Create: `apps/web/src/api/endpoints.ts`, `apps/web/src/api/services/{auth,knowledge,admin,taxonomy}.ts`
- Modify: `apps/web/src/modules/auth/AuthProvider.tsx`, `apps/web/src/modules/admin/AdminGate.tsx`, `apps/web/src/api/ErrorNotice.tsx` (URL đăng nhập lấy từ `endpoints`)
- Test: `apps/web/test/services.test.ts` (mới); test auth hiện có phải vẫn qua

**Interfaces:**
- Consumes: `request`, `ApiError` (Task 1); kiểu từ `@devspace/shared`.
- Produces:
  - `endpoints`: `API_BASE = "/api/v1"`; `endpoints.loginUrl` (đầy đủ, dùng cho `href`); các hàm dựng đường dẫn tương đối (đã `encodeURIComponent` id/slug): `auth.{me, logout}`, `knowledge.{list, item(slug)}`, `categories`, `tags`, `admin.knowledge.{list, item(id), publish(id), unpublish(id), draft(id), favorite(id)}`, `admin.categories.{list, item(id), reorder}`, `admin.tags.{list, item(id)}`, `admin.search.reindex`.
  - `authService.me(signal?): Promise<boolean>` (ném lỗi nếu body không có `authenticated` kiểu boolean), `authService.logout(): Promise<void>`.
  - `knowledgeService`: `type ListParams = { q?: string; type?: KnowledgeType; category?: string; tags?: string[]; language?: ProgrammingLanguage; favorite?: boolean; sort?: "published" | "updated" | "title"; page?: number; pageSize?: number }`; `list(params, signal?): Promise<Page<KnowledgeSummary>>` (tag lặp thành nhiều `tag=`; bỏ field `undefined`); `item(slug, signal?): Promise<PublicKnowledge>`.
  - `taxonomyService`: `categories(signal?)`, `tags(signal?)` (giữ `cache: "reload"`).
  - `adminService`: `knowledge.{list(params, signal?), get(id, signal?), create(fields), save(id, body), publish(id, body), unpublish(id, body), discardDraft(id, body), remove(id, body), setFavorite(id, isFavorite)}` (kiểu body/trả về theo `AdminKnowledge`, `KnowledgeFields`, `AdminKnowledgeSummary` của `shared`), `categories.{create, update, remove, reorder}`, `tags.{create, update, remove}`, `search.reindex(cursor): Promise<ReindexResult>`.

- [ ] **Step 1: Viết test lỗi** trong `services.test.ts` bằng `mockApi` (dùng `server.sent`): mỗi service gọi đúng `METHOD /path`, đúng body và query (`tag` lặp, bỏ `undefined`, `pageSize`), id/slug có ký tự đặc biệt được mã hóa (`a/b c`), `authService.me` trả `true`/`false`, ném lỗi với body lạ (`{}`, `null`), `logout` chịu 204; `signal` được chuyển xuống (`init.signal` có mặt).
- [ ] **Step 2: Chạy** `npx vitest run apps/web/test/services.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `endpoints.ts`, các service; đổi `AuthProvider` sang `authService` (không còn `fetch`; lỗi bất kỳ → `"error"` như cũ; `signOut` trả `false` khi lỗi) và hai link đăng nhập sang `endpoints.loginUrl`.
- [ ] **Step 4: Chạy** `npx vitest run apps/web` — Expected: PASS (gồm `auth.test.tsx`, `client.test.tsx`).
- [ ] **Step 5: Commit** `feat(web): add endpoints and services`.

---

### Task 3: `queryKeys`, `queries` và các truy vấn

**Files:**
- Create: `apps/web/src/api/queryKeys.ts`, `apps/web/src/api/queries.ts`
- Modify: `AdminPage.tsx`, `ArticleListPage.tsx`, `EditorPage.tsx`, `KnowledgeList.tsx`, `KnowledgeListPage.tsx`, `taxonomy.ts`, `useArticle.ts`, `usePaletteResults.ts`, `HomePage.tsx`, `useTaxonomyWrite.ts` (chỉ phần invalidate)
- Test: `apps/web/test/queryKeys.test.ts` (mới); các test hiện có phải vẫn qua

**Interfaces:**
- Consumes: services (Task 2).
- Produces:
  - `keys`: `public.{all, lists(), list(params), item(slug)}`, `admin.{all, lists(), list(params), item(id)}`, `taxonomy.{all, categories(), tags()}`; tham số trong key đi qua `normalizeParams` (bỏ `undefined`, sắp và khử trùng `tags`, `status`/`q` giữ nguyên).
  - `publicQueries.{list(params), item(slug)}`, `adminQueries.{list(params), item(id)}`, `taxonomyQueries.{categories(), tags()}` trả `queryOptions({ queryKey, queryFn: ({ signal }) => service(…, signal), staleTime })` giữ `staleTime` hiện có (60 s cho public/taxonomy).
  - `KnowledgeList` nhận `params: ListParams` thay cho `search: string`; `KnowledgeListPage` dựng `params` từ `readFilters`.

- [ ] **Step 1: Viết test lỗi** trong `queryKeys.test.ts`: `keys.public.list({ tags: ["b", "a"] })` bằng với `list({ tags: ["a", "b", "a"] })`; field `undefined` không đổi key; mọi key public bắt đầu bằng `keys.public.all`; `admin.list` nằm dưới `admin.lists()`; key khác tham số thì khác. Thêm vào test hiện có của palette: gõ `ab` rồi `abc` thì request của `ab` có `signal.aborted === true` (Review Focus 2, 4); và một test mount hai danh sách cùng tham số khác thứ tự tag chỉ gửi một request.
- [ ] **Step 2: Chạy** các test vừa viết — Expected: FAIL.
- [ ] **Step 3: Implement** keys và queries; đổi mọi `useQuery({ queryKey, queryFn })` sang `useQuery(<queries>…)`; palette dùng `publicQueries.list({ q, pageSize: 8 })` cộng `enabled`; invalidate dùng `keys.admin.lists()` và `keys.taxonomy.categories()/tags()`.
- [ ] **Step 4: Chạy** `npx vitest run apps/web` — Expected: PASS.
- [ ] **Step 5: Commit** `refactor(web): use query key factory and queryOptions`.

---

### Task 4: Các lời gọi còn lại, xóa `client.ts`, test kiến trúc

**Files:**
- Modify: `Editor.tsx`, `ArticleListPage.tsx` (favorite), `AdminPage.tsx` (reindex), `useTaxonomyWrite.ts`, `CategoriesPage.tsx`, `TagsPage.tsx`, và mọi import `ApiError` (đổi sang `api/httpClient`)
- Delete: `apps/web/src/api/client.ts`
- Test: `apps/web/test/architecture.test.ts` (mới)

**Interfaces:**
- Consumes: `adminService`, `authService`, `ApiError`.
- Produces: `useTaxonomyWrite(name).send(action: () => Promise<unknown>, onSuccess?)` (thay cho `{ path, method, body }`); `Editor` truyền các thunk gọi `adminService.knowledge.*`.

- [ ] **Step 1: Viết test lỗi** `architecture.test.ts` (đọc mọi file `.ts`/`.tsx` dưới `apps/web/src` bằng `node:fs`): không file nào ngoài `api/httpClient.ts` chứa `fetch(` (trừ `refetch(`); không file nào ngoài `api/endpoints.ts` chứa `/api/v1`; không file nào ngoài `api/` và `api/services/` import `request` từ `httpClient`; không file nào import `api/client`; không file trong `modules/` hay `pages/` chứa chuỗi đường dẫn API viết tay (`"/admin/`, `` `/admin/ ``, `"/knowledge?`, `` `/knowledge/${ `` trong lời gọi service — kiểm bằng danh sách mẫu chỉ áp dụng cho dòng có `request(`/`api(`).
- [ ] **Step 2: Chạy** `npx vitest run apps/web/test/architecture.test.ts` — Expected: FAIL (còn lời gọi trực tiếp).
- [ ] **Step 3: Implement** chuyển các lời gọi còn lại sang service; xóa `client.ts`; sửa import `ApiError`.
- [ ] **Step 4: Chạy toàn bộ** `npm run lint && npm run typecheck && npm test` — Expected: không lỗi; mọi test qua; `bundle.test.ts` vẫn dưới 250 KB gzip. Cập nhật README (mục Cấu trúc: tầng `api/`).
- [ ] **Step 5: Commit** `refactor(web): route every API call through services`.

---

## Self-review

- **Coverage:** 4 nhận xét → khai báo chung (Task 2), tầng service (Task 2–4), không gọi `fetch` trực tiếp + timeout/retry (Task 1, 2, 4, test kiến trúc), `queryKey` (Task 3).
- **Nhất quán tên:** `request`, `httpConfig`, `ApiError`, `endpoints`, `*Service`, `keys`, `*Queries`, `ListParams`, `normalizeParams` dùng đồng nhất.
- **Tỷ lệ:** chỉ chữ ký, giá trị chốt và assertion.
