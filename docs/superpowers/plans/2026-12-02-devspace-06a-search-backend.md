# DevSpace Search Backend Implementation Plan (giai đoạn 6a/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `GET /knowledge?q=` tìm được bài published (không dấu, theo tiền tố, camelCase) và xếp theo độ liên quan; index luôn khớp bài published; owner dựng lại index được từ trang admin.

**Architecture:** Bảng `knowledge_fts` (đã có ở migration `0001`) được cập nhật trong cùng batch D1 với mỗi lần ghi bài, nên không lệch và rollback cùng lúc khi bản ghi bị 409. Cả text đưa vào index lẫn query đi qua `normalizeText` của `shared`. `q` của list public lấy id đã xếp hạng từ FTS rồi dùng lại pipeline lọc, phân trang và nạp tag hiện có. Reindex xử lý 10 bài mỗi request theo cursor.

**Tech Stack:** SQLite FTS5 trên D1, Hono 4, Zod 4, React 19.3 + TanStack Query, Vitest 4.1 (`@cloudflare/vitest-pool-workers` cho worker, jsdom cho web).

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§9, §10, §14, §15; FRD §6.1)

## Phạm vi

Chỉ phần backend của search và nút Rebuild. Command palette và trang kết quả `/knowledge?q=` thuộc 6b; SEO thuộc 6c. Không đổi schema DB (`knowledge_fts` đã tồn tại), không thêm dependency.

## Global Constraints

- Node `>=24.15`, npm 11, `typescript` `~6.0.3`, `vitest` `~4.1.0`.
- Index chỉ chứa bài `published`: title, summary, toàn bộ Markdown (gồm code). Bản nháp không bao giờ vào index.
- Dùng cùng `normalizeText` cho text đưa vào index và cho query. Mỗi từ trong query bọc ngoặc kép và thêm `*`; nhiều từ nghĩa là phải khớp tất cả. Query rỗng sau chuẩn hóa thì bỏ qua `q`.
- Xếp hạng `bm25`, title nặng hơn summary, summary nặng hơn body. Có `q` thì xếp theo độ liên quan, bỏ qua `sort`.
- `q` của API public tối đa 200 ký tự. `q` của `GET /admin/knowledge` vẫn chỉ tìm theo title (không đổi).
- `POST /admin/search/reindex` xử lý 10 bài mỗi lần và trả `cursor`; cần cookie session và header `Origin` như mọi endpoint admin.
- Mỗi request dưới 50 query D1; ghi nhiều dòng thì gộp trong `db.batch`.
- API public gửi `Cache-Control: public, max-age=60` (giữ nguyên).
- Giao diện tiếng Anh. Tên test và README tiếng Việt. Không đọc hay ghi `.dev.vars`.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. Bài đang published nhưng có bản nháp chưa publish: tìm theo nội dung nháp không ra, tìm theo nội dung đã publish vẫn ra. Test ở Task 2.
2. Ghi bài bị 409 (version cũ) hoặc trùng slug: index không đổi. Test ở Task 2.
3. Query toàn dấu câu, có dấu `"`, `*`, `-`, từ khóa FTS (`AND`, `NEAR`): không lỗi cú pháp FTS, không 500. Test ở Task 1 và 3.
4. Bài chưa bao giờ index (dữ liệu có trước giai đoạn này) và bài đã xóa còn sót trong index: Rebuild sửa cả hai. Test ở Task 4.
5. Tiếng Việt gõ không dấu, NFD và NFC cho cùng kết quả; `useDebounce` tìm được bằng `debounce`. Test ở Task 1 và 3.

## Quyết định của plan (cần duyệt)

| Quyết định | Lý do |
|---|---|
| Cập nhật FTS trong `knowledgeRepository` (cùng batch với ghi bài), không dùng trigger SQL | Trigger không gọi được `normalizeText` (bỏ dấu, tách camelCase) |
| Mỗi lần ghi bài xóa rồi chèn lại dòng FTS, kể cả khi chỉ sửa bản nháp | Đơn giản; bài ≤ 100 KB. `shortcut:` ghi trong code, chỉ so sánh nội dung nếu ghi chậm |
| `DELETE FROM knowledge_fts WHERE knowledge_id = ?` quét cả bảng (cột `UNINDEXED`) | Thư viện vài nghìn bài; đổi sang `rowid = rowid của items` nếu chậm |
| Có `q`: lấy id đã xếp hạng từ FTS, lọc và phân trang trong code hiện có, sắp theo vị trí trong danh sách xếp hạng | Dùng lại `listPublicKnowledge`, tránh trùng tên cột `title`/`summary` giữa FTS và `knowledge_items` |
| Lần Rebuild đầu (không `cursor`) xóa cả bảng FTS rồi mới index | Dọn dòng mồ côi của bài đã xóa; tương thích quy trình backup trong spec |
| `cursor` là id bài cuối của lô trước (sắp theo `id`) | Ổn định khi bài đổi trong lúc rebuild; lô cuối trả `null` |

## Cấu trúc file

| File | Trách nhiệm |
|---|---|
| `packages/shared/src/text.ts` | Thêm `normalizeText` |
| `packages/shared/src/api.ts` | `q` trong `publicListQuerySchema`; `reindexSchema`; kiểu `ReindexResult` |
| `apps/worker/src/repos/search.ts` (mới) | `matchQuery`, `indexStatements`, `rankedIds`, `reindexBatch` |
| `apps/worker/src/repos/knowledge.ts` | Gọi `indexStatements` trong `writes` và `delete` |
| `apps/worker/src/repos/knowledgeQueries.ts` | `q` trong `listPublicKnowledge` |
| `apps/worker/src/routes/adminSearch.ts` (mới) | `POST /search/reindex`; đăng ký trong `apps/worker/src/index.ts` |
| `apps/worker/test/{search.test.ts,helpers.ts}` | Test search và reindex; `reset` xóa cả FTS |
| `apps/web/src/modules/admin/AdminPage.tsx` | Nút "Rebuild search index" |
| `README.md` | Mô tả search, quy trình backup |

---

### Task 1: `normalizeText` và schema dùng chung

**Files:**
- Modify: `packages/shared/src/text.ts`, `packages/shared/src/api.ts`
- Test: `packages/shared/src/text.test.ts`, `packages/shared/src/api.test.ts`

**Interfaces:**
- Produces: `normalizeText(input: string): string` (ASCII-hóa dấu tiếng Việt, từ cách nhau một dấu cách); `publicListQuerySchema` có thêm `q?: string` (≤ 200); `reindexSchema = z.object({ cursor: z.string().min(1).max(100).nullable() })`; `interface ReindexResult { indexed: number; cursor: string | null }`.

- [ ] **Step 1: Viết test lỗi.** Trong `text.test.ts`, `describe("normalizeText")`:
  - `it.each`: `"useDebounce"` → `"usedebounce use debounce"`; `"HTMLParser"` → `"htmlparser html parser"`; `"React Hooks: useState()"` → `"react hooks usestate use state"`; `"Đường dẫn"` → `"duong dan"`; `"http2"` → `"http2"`; `"  ?! "` → `""`; `""` → `""`.
  - `it("NFD và NFC cho cùng kết quả")`: `normalizeText("Quản Lý".normalize("NFD"))` bằng `normalizeText("Quản Lý".normalize("NFC"))` và bằng `"quan ly"`.
  - Trong `api.test.ts`: `publicListQuerySchema.parse({ q: "a".repeat(201) })` bị từ chối; `parse({ q: "debounce" }).q` là `"debounce"`; `reindexSchema.safeParse({ cursor: null }).success` là `true`, `{}` và `{ cursor: "" }` là `false`.
- [ ] **Step 2: Chạy** `npx vitest run packages/shared` — Expected: FAIL (`normalizeText` và `reindexSchema` chưa có).
- [ ] **Step 3: Implement** `normalizeText` trong `text.ts`: chuẩn hóa NFC, lấy từng từ bằng `/[\p{L}\p{N}]+/gu`; với mỗi từ phát ra `foldText(từ)`, và nếu từ tách được ở ranh giới camelCase (tách trên chữ gốc, trước khi hạ chữ thường, ví dụ bằng `/(?<=[\p{Ll}\p{N}])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u`) thì phát thêm từng phần đã `foldText`. Nối bằng một dấu cách. Thêm `q` vào `publicListQuerySchema`, `reindexSchema` và `ReindexResult` vào `api.ts` (kiểu thường, không kéo Zod vào bundle web: để `ReindexResult` cạnh các interface hiện có).
- [ ] **Step 4: Chạy** lại lệnh trên — Expected: PASS.
- [ ] **Step 5: Commit** `feat(shared): add normalizeText and search schemas`.

---

### Task 2: Giữ index khớp với bài published

**Files:**
- Create: `apps/worker/src/repos/search.ts`
- Modify: `apps/worker/src/repos/knowledge.ts` (hàm `writes` và `delete`), `apps/worker/test/helpers.ts` (`reset` thêm `"DELETE FROM knowledge_fts"`)
- Test: `apps/worker/test/search.test.ts` (mới)

**Interfaces:**
- Consumes: `normalizeText` (Task 1); `KnowledgeItem` từ `@devspace/core`.
- Produces: `indexStatements(db: D1Database, item: Pick<KnowledgeItem, "id" | "title" | "summary" | "contentMarkdown" | "status">): D1PreparedStatement[]` — luôn gồm `DELETE FROM knowledge_fts WHERE knowledge_id = ?`, thêm `INSERT INTO knowledge_fts (knowledge_id, title, summary, body)` với ba trường đã `normalizeText` khi `status === "published"`; `matchQuery(q: string): string | null` (làm ở Task 3 nhưng khai báo ở file này).

- [ ] **Step 1: Viết test lỗi** trong `search.test.ts` (dùng `admin`, `reset`, helper `create`/`publish`/`save` giống `adminKnowledge.test.ts`; đọc FTS bằng `SELECT knowledge_id, title, summary, body FROM knowledge_fts`):
  - `it("publish thêm dòng FTS đã chuẩn hóa")`: bài `title: "Đồng bộ useDebounce"`, `contentMarkdown: "Dùng `useDebounce` để trễ"` → sau publish có đúng 1 dòng, `title` chứa `dong bo usedebounce use debounce`, `body` chứa `debounce`.
  - `it("bài nháp không vào index")`: tạo không publish → 0 dòng.
  - `it("sửa bản nháp của bài đang published không đổi nội dung đã index")`: sau publish rồi `save` với `title: "Khác"` và `contentMarkdown: "nội dung nháp mới"` → dòng FTS vẫn là bản đã publish (Review Focus 1).
  - `it("publish lại bản đã sửa thì index đổi")`.
  - `it("unpublish gỡ dòng FTS")`, `it("xóa bài gỡ dòng FTS")`.
  - `it("ghi bị 409 không đổi index")`: giữ `updatedAt` cũ, `save` bằng version cũ → status 409 và dòng FTS không đổi; `it("slug trùng khi tạo không để lại dòng FTS")` (Review Focus 2).
- [ ] **Step 2: Chạy** `npx vitest run apps/worker/test/search.test.ts` — Expected: FAIL (không có dòng FTS).
- [ ] **Step 3: Implement** `indexStatements` trong `search.ts`. Trong `knowledge.ts`, thêm `...indexStatements(db, item)` vào mảng `writes` (sau câu upsert item) và thêm câu xóa FTS vào batch của `delete` (trước `DELETE FROM knowledge_items`). Thêm comment `shortcut:` về việc ghi lại index mỗi lần và quét bảng khi xóa (xem bảng quyết định).
- [ ] **Step 4: Chạy** `npx vitest run apps/worker` — Expected: PASS, test cũ không vỡ (kiểm tra `adminKnowledge.test.ts` vì `dump`/`reset` đổi).
- [ ] **Step 5: Commit** `feat(worker): keep search index in step with published items`.

---

### Task 3: `q` trên danh sách public

**Files:**
- Modify: `apps/worker/src/repos/search.ts`, `apps/worker/src/repos/knowledgeQueries.ts` (hàm `listPublicKnowledge`)
- Test: `apps/worker/test/search.test.ts`

**Interfaces:**
- Consumes: `normalizeText`; `indexStatements` (Task 2); `PublicListQuery.q` (Task 1).
- Produces: `matchQuery(q: string): string | null` — từ `normalizeText(q)`, mỗi từ thành `"từ"*`, nối bằng dấu cách, `null` nếu rỗng; `rankedIds(db: D1Database, match: string): Promise<string[]>` — id từ `knowledge_fts` theo `bm25(knowledge_fts, 0, 10, 5, 1)` tăng dần, rồi `knowledge_id`.

- [ ] **Step 1: Viết test lỗi.** Test thuần cho `matchQuery`: `"useDebounce"` → `"usedebounce"* "use"* "debounce"*`; `' ?! '` → `null`; `'say "hi" AND -x*'` → `"say"* "hi"* "and"* "x"*`. Test qua `call("/api/v1/knowledge?q=...")` với bài tạo bằng `admin` + publish:
  - `it("tìm không dấu: dong bo ra Đồng bộ")`; `it("tìm 'debounce' ra bài chứa useDebounce, 'debou' cũng ra")`.
  - `it("nhiều từ phải khớp tất cả")`.
  - `it("title khớp xếp trước body khớp dù publish sớm hơn")` và `it("có q thì bỏ qua sort")` (`?q=...&sort=title` vẫn theo độ liên quan).
  - `it("kết hợp với type, tag, category, favorite và phân trang")`: `total` đếm đúng số khớp, `pageSize=1&page=2` trả bài thứ hai theo độ liên quan.
  - `it("không tìm thấy bài nháp hay bài đã unpublish")`.
  - `it.each(['"', '*', '-', 'AND', 'NEAR(', '"a', '()', '?!'])("q=%s không gây lỗi")`: status 200; riêng `'?!'` trả toàn bộ bài (như không có `q`).
  - `it("q rỗng hoặc chỉ khoảng trắng như không có q")`.
- [ ] **Step 2: Chạy** `npx vitest run apps/worker/test/search.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `matchQuery` và `rankedIds` trong `search.ts`. Trong `listPublicKnowledge`: nếu `matchQuery(query.q ?? "")` khác `null`, gọi `rankedIds`, thêm điều kiện `id IN (SELECT value FROM json_each(?))` với các id đó (danh sách rỗng thì trả `paginate([], query)` ngay), và sau khi lấy `matches` thì sắp theo vị trí trong danh sách xếp hạng thay cho `ORDER[query.sort]`/sắp title. Phần còn lại (phân trang, `withTags`) giữ nguyên. Cập nhật comment `shortcut:` hiện có nếu cần.
- [ ] **Step 4: Chạy** `npx vitest run apps/worker` — Expected: PASS (gồm `public.test.ts`).
- [ ] **Step 5: Commit** `feat(worker): search published knowledge with q`.

---

### Task 4: Reindex endpoint

**Files:**
- Modify: `apps/worker/src/repos/search.ts`, `apps/worker/src/index.ts`
- Create: `apps/worker/src/routes/adminSearch.ts`
- Test: `apps/worker/test/search.test.ts`

**Interfaces:**
- Consumes: `indexStatements`, `reindexSchema`, `ReindexResult` (Task 1–2); `readJson` từ `../http/validate`.
- Produces: `reindexBatch(db: D1Database, cursor: string | null): Promise<ReindexResult>` — lô đầu (`cursor === null`) xóa cả `knowledge_fts`, rồi lấy tối đa 10 bài `published` có `id > cursor` sắp theo `id`, index chúng trong một batch; `cursor` trả về là id cuối nếu lô đủ 10, ngược lại `null`. Route `POST /api/v1/admin/search/reindex` body `{ cursor }` → `ReindexResult`.

- [ ] **Step 1: Viết test lỗi.**
  - `it("dựng lại index từ đầu")`: chèn bằng SQL thô 3 bài published, 1 bài draft, và 1 dòng FTS mồ côi (`knowledge_id = 'ghost'`); gọi `admin("POST", "/search/reindex", { cursor: null })` → `{ indexed: 3, cursor: null }`; FTS có đúng 3 dòng (không `ghost`, không draft); `?q=` tìm ra các bài đó (Review Focus 4).
  - `it("25 bài: ba lượt 10, 10, 5 theo cursor")`: `indexed` và `cursor` từng lượt; lượt đầu xóa FTS cũ, lượt sau không xóa dòng của lượt trước; sau lượt cuối đủ 25 dòng, không trùng.
  - `it("đúng 10 bài: lượt thứ hai trả indexed 0 và cursor null")`.
  - `it("gọi lại nhiều lần không nhân đôi dòng")`.
  - `it("body sai bị 400")`: `{}`, `{ cursor: "" }`, `{ cursor: 5 }`.
  - `it("cần đăng nhập và Origin")`: không cookie → 401; có cookie nhưng thiếu `Origin` → 403 (dùng `call` thô như `security.test.ts`).
- [ ] **Step 2: Chạy** `npx vitest run apps/worker/test/search.test.ts` — Expected: FAIL (404).
- [ ] **Step 3: Implement** `reindexBatch`, route `adminSearchRoutes` (Hono, `readJson(c, reindexSchema)` rồi `c.json(await reindexBatch(c.env.DB, cursor))`) và đăng ký `app.route("/api/v1/admin", adminSearchRoutes)` trong `index.ts` cạnh hai route admin khác.
- [ ] **Step 4: Chạy** `npx vitest run apps/worker` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(worker): add search reindex endpoint`.

---

### Task 5: Nút Rebuild trong admin và README

**Files:**
- Modify: `apps/web/src/modules/admin/AdminPage.tsx`, `README.md`
- Test: `apps/web/test/admin.test.tsx`

**Interfaces:**
- Consumes: `POST /admin/search/reindex` body `{ cursor: string | null }` → `ReindexResult` (Task 4); `api` từ `../../api/client`; `ErrorNotice`.
- Produces: nút "Rebuild search index" trong `AdminPage`.

- [ ] **Step 1: Viết test lỗi** trong `admin.test.tsx` (dùng `mockApi`, route `"POST /admin/search/reindex"`, `server.sent(...)`):
  - `it("Rebuild gọi lặp tới khi hết cursor")`: handler trả `{ indexed: 10, cursor: "a" }` rồi `{ indexed: 4, cursor: null }`; bấm "Rebuild search index"; thấy "Search index rebuilt: 14 articles"; request thứ nhất có body `{ cursor: null }`, thứ hai `{ cursor: "a" }`; trong lúc chạy nút bị disable.
  - `it("lỗi giữa chừng: báo lỗi, thử lại bắt đầu lại từ đầu")`: lượt hai trả `fail(500, "internal")` → hiện `role="alert"` kèm nút "Try again" của `ErrorNotice`; thử lại gửi `{ cursor: null }`.
- [ ] **Step 2: Chạy** `npx vitest run apps/web/test/admin.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** nút trong `AdminPage` bằng `useMutation`: vòng lặp gọi `api<ReindexResult>("/admin/search/reindex", { method: "POST", body: { cursor } })` cộng dồn `indexed` cho tới `cursor === null`; hiện trạng thái đang chạy, kết quả và lỗi bằng `ErrorNotice`, dùng `BUTTON` từ `../../ui`. Cập nhật README: dòng trạng thái giai đoạn (6a: có `q` trên `/knowledge`, chưa có palette), bảng API (`q` hết "chưa có tác dụng"; thêm `POST /admin/search/reindex`), mục Search (cách chuẩn hóa) và quy trình backup trong spec §10 (xóa `knowledge_fts`, `wrangler d1 export`, tạo lại bảng bằng câu `CREATE VIRTUAL TABLE` ở `apps/worker/migrations/0001_search_fts.sql`, bấm Rebuild; search không chạy trong khoảng này).
- [ ] **Step 4: Chạy toàn bộ** `npm run lint && npm run typecheck && npm test` — Expected: không lỗi; tất cả test qua (425 cũ + test mới).
- [ ] **Step 5: Commit** `feat(web): add search rebuild button and document search`.

---

## Self-review

- **Spec coverage:** §9 `q` và reindex → Task 3–4; §10 `normalizeText`, cùng hàm cho index và query, `"từ"*`, query rỗng bỏ qua, chỉ bài published, bm25 title > summary > body, reindex 10 bài/lần, nút Rebuild, backup → Task 1–5. Command palette, `/knowledge?q=` UI → 6b (ngoài phạm vi, đã nêu).
- **Nhất quán tên:** `normalizeText`, `matchQuery`, `rankedIds`, `indexStatements`, `reindexBatch`, `reindexSchema`, `ReindexResult` dùng đồng nhất giữa các task.
- **Tỷ lệ:** thân hàm không chép vào plan; chỉ chữ ký, giá trị spec và assertion.
