# DevSpace SEO Implementation Plan (giai đoạn 6c/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang public trả HTML có title, description, canonical và Open Graph đúng cho từng bài; slug không tồn tại hay chưa publish trả 404 và `noindex`; có `sitemap.xml` và `robots.txt`; trang admin, settings, kết quả tìm kiếm và API không bị index.

**Architecture:** Chỉ sửa `apps/worker`. Với request trang (không phải API, không phải `/assets/*`), Worker lấy `index.html` từ `ASSETS`, tính `PageMeta` từ đường dẫn (một query D1 chỉ cho `/knowledge/:slug`), rồi dùng `HTMLRewriter` đặt `title` và thêm các thẻ meta. `sitemap.xml` và `robots.txt` là route của Worker, dựng từ `APP_ORIGIN` và bài published. Phần web không đổi.

**Tech Stack:** Hono 4, Cloudflare Workers `HTMLRewriter`, D1, Vitest 4.1 (`@cloudflare/vitest-plugin`).

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§11, §14, §15, §16; FRD §13)

## Phạm vi

SEO phía Worker. Không prerender nội dung bài (giới hạn đã chấp nhận ở §11: bot mạng xã hội thấy meta, nội dung chỉ có sau khi chạy JavaScript). Tool chưa tồn tại (giai đoạn 7) nên `/tools` và `/tools/:slug` chưa vào sitemap; giai đoạn 7 thêm tool đang bật vào `resolvePageMeta` và sitemap. Không đổi schema DB, `shared` hay `apps/web`.

## Global Constraints

- Node `>=24.15`, npm 11, `typescript` `~6.0.3`, `vitest` `~4.1.0`. Không dependency mới.
- Worker `HTMLRewriter` đặt `title`, description, canonical, `og:title`, `og:description`, `og:type`, `og:url`. Áp dụng cho `/`, `/knowledge`, `/knowledge/:slug`, `/tools`.
- Bài viết dùng `seo_title` hoặc `title`; `seo_description` hoặc `summary` hoặc mô tả mặc định.
- Slug không tồn tại hoặc chưa publish: trả SPA (`index.html`) với status 404 và `noindex`.
- `/admin`, `/settings` và trang kết quả tìm kiếm (`/knowledge` có `q`): `noindex`.
- `/sitemap.xml` sinh từ bài published (và tool đang bật, từ giai đoạn 7). `robots.txt` cho phép crawl, không chặn `/api` vì crawler cần gọi API để render. Mọi response `/api/*` gửi `X-Robots-Tag: noindex`.
- URL tuyệt đối luôn dựng từ `APP_ORIGIN` (`appOrigin(env)`), không bao giờ từ header `Host` của request.
- Visitor không thấy bản nháp qua meta hay sitemap: chỉ đọc `knowledge_items` có `status = 'published'`, không bao giờ đọc `knowledge_drafts`.
- Worker nằm trong 10 ms CPU: trang chèn meta chạy tối đa một query D1 (chỉ `/knowledge/:slug`), không đọc nội dung Markdown.
- CSP giữ nguyên và vẫn gắn cho HTML đã chèn meta (`withCsp`).
- Test tên tiếng Việt, README tiếng Việt, mô tả mặc định bằng tiếng Anh. Không đọc hay ghi `.dev.vars`.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. Slug của bản nháp, bài đã unpublish, bài không tồn tại, và slug hỏng (`%E0%A4%A`, `%00`, rất dài): đều 404 + `noindex`, không có chữ nào của bản nháp trong meta hay sitemap, không 500. Test ở Task 1 và 3.
2. `seo_title` hay `seo_description` chứa `"`, `<`, `&`, `</title><script>`: không phá được thẻ, không chèn được phần tử; CSP vẫn gắn. Test ở Task 2.
3. Trình duyệt gửi `If-None-Match` hay `If-Modified-Since` của shell khi vào slug khác: không được trả 304 mất meta, và không có `ETag` cũ của shell trên response đã đổi nội dung; response không bị cache dùng chung. Test ở Task 2.
4. `/knowledge?q=x`, `/knowledge?type=hook`, `/knowledge/abc/` (dấu `/` cuối), `/Knowledge/abc`: chỉ có `q` mới `noindex`; canonical của `/knowledge` bỏ query; dấu `/` cuối vẫn tra đúng slug. Test ở Task 1.
5. File không phải HTML (`/theme.js`, `/assets/*`) và response `ASSETS` không phải 200 đi qua nguyên vẹn; đường dẫn không thuộc danh sách không đụng D1; HEAD nhận cùng meta và status như GET. Test ở Task 1 và 2.

## Quyết định của plan (cần duyệt)

| Quyết định | Lý do |
|---|---|
| `<title>` là `<seo_title hoặc title> · DevSpace`, `og:title` là `<seo_title hoặc title>` | Khớp `document.title` mà `ArticlePage` đặt sau khi chạy JS |
| Thêm thẻ vào cuối `<head>` bằng `append`, chỉ thay nội dung `<title>` | `index.html` chưa có thẻ nào ngoài `title`; không cần sửa `apps/web` |
| Bỏ `If-None-Match`/`If-Modified-Since` khỏi request gửi `ASSETS`, bỏ `ETag`/`Content-Length`/`Last-Modified` khỏi response, gửi `Cache-Control: no-cache` | Shell giống nhau cho mọi slug nhưng meta thì khác; 304 hay cache sẽ trả meta của trang khác. Giữ unpublish có hiệu lực ngay |
| Canonical là `APP_ORIGIN` + đường dẫn chuẩn hóa (không query, không `/` cuối) | Một URL cho một trang; query của filter không nhân bản trang |
| Đường dẫn không thuộc danh sách (kể cả `/favorites`, path lạ) giữ nguyên hành vi hiện tại | Spec chỉ liệt kê các trang trên; path lạ vẫn do SPA hiện NotFound |
| `robots.txt` do Worker dựng, có dòng `Sitemap: <APP_ORIGIN>/sitemap.xml` | Cần URL tuyệt đối, mà origin chỉ có trong secret |
| `lastmod` của sitemap là `updated_at` của bài (ISO). Lưu bản nháp của bài đang published không đổi cột này (`packages/core/src/knowledge.ts`), nên không lộ hoạt động sửa nháp | Không lộ thông tin của bản nháp |
| `sitemap.xml` tối đa 50.000 URL không tách file, `shortcut:` ghi trong code | Thư viện cá nhân; spec của giao thức sitemap cho phép tới 50.000 |
| Mô tả mặc định: `A developer knowledge library and browser tools.` | Cùng câu với trang chủ |

## Cấu trúc file (trong `apps/worker`)

| File | Trách nhiệm |
|---|---|
| `src/seo/pageMeta.ts` (mới) | `PageMeta`, `resolvePageMeta` |
| `src/seo/rewrite.ts` (mới) | `applyMeta`: `HTMLRewriter`, header, status |
| `src/seo/sitemap.ts` (mới) | `sitemapXml`, `robotsTxt` |
| `src/index.ts` | Route `/sitemap.xml`, `/robots.txt`; nhánh trang dùng meta; `X-Robots-Tag` cho `/api/*` |
| `test/{pageMeta,seoPages,sitemap,robots}.test.ts`, `test/routing.test.ts` | Test |
| `README.md` (gốc repo) | Mô tả SEO |

---

### Task 1: `resolvePageMeta`

**Files:**
- Create: `apps/worker/src/seo/pageMeta.ts`
- Test: `apps/worker/test/pageMeta.test.ts` (mới)

**Interfaces:**
- Produces:
  - `interface PageMeta { title: string; ogTitle: string; description: string; canonical: string; ogType: "website" | "article"; noindex: boolean; status: 200 | 404 }` (`title` là chuỗi cho thẻ `<title>`, `ogTitle` cho `og:title`).
  - `resolvePageMeta(db: D1Database, origin: string, url: URL): Promise<PageMeta | null>` — `null` nghĩa là không đụng tới trang. `origin` là kết quả `appOrigin(env)`.
  - Bảng kết quả theo `url.pathname` (bỏ một `/` cuối, so khớp chữ thường cho phần tĩnh):
    - `/` → `title: "DevSpace"`, `ogTitle: "DevSpace"`, mô tả mặc định, canonical `<origin>/`, `website`, index.
    - `/knowledge` → `title: "Knowledge · DevSpace"`, canonical `<origin>/knowledge` (bỏ query); `noindex` khi `url.searchParams` có `q`.
    - `/tools` → `title: "Developer Tools · DevSpace"`, canonical `<origin>/tools`.
    - `/admin`, `/admin/...`, `/settings` → `noindex: true`, `title` là `DevSpace`, canonical là chính đường dẫn đó.
    - `/knowledge/<slug>` (slug sau `decodeURIComponent`, không chứa `/`): một query `SELECT title, summary, seo_title AS seoTitle, seo_description AS seoDescription FROM knowledge_items WHERE slug = ? AND status = 'published'`; có → `article`, `status: 200`, index; không có, slug giải mã lỗi, hoặc slug rỗng → `status: 404`, `noindex: true`, title `Article not found · DevSpace`, mô tả mặc định, canonical vẫn là URL đã chuẩn hóa.
    - mọi path khác → `null`.

- [ ] **Step 1: Viết test lỗi** trong `pageMeta.test.ts` (chèn bài bằng SQL thô như `public.test.ts`; `origin = "https://devspace.test"`; một bài published `debounce` có `seo_title`/`seo_description`, một bài published chỉ có `title`/`summary`, một bài `status = 'draft'`, và một bài published có bản nháp trong `knowledge_drafts` với title `DRAFT TITLE`):
  - `it("trang chủ, /knowledge và /tools có title và canonical")` (3 case bằng `it.each`).
  - `it("bài published: seo_title và seo_description được ưu tiên, rồi title và summary")`; `og:title` không có hậu tố.
  - `it("bài không có summary: mô tả mặc định")`.
  - `it.each(["draft-slug", "khong-co", "%E0%A4%A", "%00", "a".repeat(5000)])("slug %j: 404 và noindex")` kèm khẳng định chuỗi `DRAFT TITLE` không xuất hiện trong `JSON.stringify(meta)` (Review Focus 1).
  - `it("bài published có bản nháp: meta lấy từ bản đã publish")`.
  - `it("/knowledge có q thì noindex, canonical bỏ query; type=hook thì không noindex")` (Review Focus 4).
  - `it.each(["/knowledge/debounce/", "/Knowledge", "/KNOWLEDGE/"])`: dấu `/` cuối vẫn tra đúng slug / trang; phần tĩnh không phân biệt hoa thường, nhưng slug thì phân biệt (`/knowledge/Debounce` là 404).
  - `it.each(["/admin", "/admin/knowledge/x", "/settings"])("%s noindex")`.
  - `it.each(["/favorites", "/nope", "/api/v1/knowledge", "/assets/x.js"])("%s trả null và không query D1")`: spy `db.prepare` không bị gọi.
- [ ] **Step 2: Chạy** `npx vitest run apps/worker/test/pageMeta.test.ts` — Expected: FAIL (không có module).
- [ ] **Step 3: Implement** `resolvePageMeta` theo bảng trên; hằng số `DEFAULT_DESCRIPTION = "A developer knowledge library and browser tools."` và `SITE = "DevSpace"` xuất ra để Task 2 và 3 dùng.
- [ ] **Step 4: Chạy** lệnh trên — Expected: PASS.
- [ ] **Step 5: Commit** `feat(worker): resolve page metadata from the path`.

---

### Task 2: Chèn meta vào HTML

**Files:**
- Create: `apps/worker/src/seo/rewrite.ts`
- Modify: `apps/worker/src/index.ts` (nhánh `app.all("*")`)
- Test: `apps/worker/test/seoPages.test.ts` (mới); sửa `test/routing.test.ts` và `test/csp.test.ts` nếu chữ ký thay đổi

**Interfaces:**
- Consumes: `resolvePageMeta`, `PageMeta` (Task 1); `appOrigin`, `withCsp` từ `./http/security`.
- Produces: `applyMeta(response: Response, meta: PageMeta): Response` — chỉ đụng response có `content-type` chứa `text/html` và `status` 200; ngược lại trả nguyên. Với response được đụng: `HTMLRewriter` thay nội dung `<title>` bằng `meta.title` (đã thoát HTML) và thêm vào cuối `<head>`: `<meta name="description">`, `<link rel="canonical">`, `<meta property="og:title|og:description|og:type|og:url">` (`og:url` bằng canonical), và `<meta name="robots" content="noindex">` khi `meta.noindex`; đặt status `meta.status`; bỏ `etag`, `content-length`, `last-modified`; đặt `Cache-Control: no-cache`. Mọi giá trị vào thuộc tính hay text đều được thoát `& < > "`.
- Nhánh trang trong `index.ts`: trước khi gọi `ASSETS.fetch`, bỏ `if-none-match` và `if-modified-since` khỏi request (chỉ khi `resolvePageMeta` trả khác `null`); kết quả đi qua `applyMeta` rồi `withCsp`. Request không phải `GET`/`HEAD` hay `resolvePageMeta` trả `null` thì giữ đường cũ.

- [ ] **Step 1: Viết test lỗi.** Trong `seoPages.test.ts` dùng `ASSETS` giả trả `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DevSpace</title></head><body><div id="root"></div></body></html>` (`content-type: text/html`, `etag: "shell"`), gọi qua `call(path, init, { ASSETS })` của `helpers.ts`, đọc kết quả bằng `res.text()`:
  - `it("bài published: title, description, canonical và Open Graph đúng")` (§16): kiểm `<title>Tiêu đề · DevSpace</title>`, `name="description" content="…"`, `rel="canonical" href="https://devspace.test/knowledge/debounce"`, `og:title`, `og:description`, `og:type" content="article"`, `og:url`; không có `noindex`.
  - `it("trang chủ và /knowledge có meta mặc định")`.
  - `it("slug nháp, đã unpublish, không tồn tại: status 404, noindex, shell vẫn còn")`; body chứa `id="root"`, không chứa `DRAFT TITLE` (Review Focus 1).
  - `it("/admin, /settings và /knowledge?q=x có noindex, status 200")`.
  - `it("seo_title và seo_description chứa dấu nháy, <, & và </title><script>: bị thoát")`: tạo bài với `seo_title = 'A"B</title><script>alert(1)</script>'`; body không chứa `<script>alert`, có `&lt;/title&gt;`, và đếm đúng một thẻ `<title>` (Review Focus 2).
  - `it("vẫn có CSP trên HTML đã chèn meta")`.
  - `it("If-None-Match của shell không dẫn tới 304 và không còn ETag cũ")`: gửi `If-None-Match: "shell"` tới `/knowledge/debounce`, `ASSETS` giả trả 304 nếu thấy header đó (khẳng định header đã bị bỏ trước khi gọi `ASSETS`); response 200, không có `etag`, có `cache-control: no-cache` (Review Focus 3).
  - `it("file không phải HTML, /assets, response không phải 200 và API đi qua nguyên vẹn, không query D1")`: `/theme.js` (`text/javascript`), `/favorites`, `/nope`, `ASSETS` trả 500 hay 304 cho `/`; ở các case đó spy `db.prepare` không bị gọi khi `resolvePageMeta` trả `null`; riêng `/` với `ASSETS` trả 304 thì response vẫn 304 (Review Focus 5).
  - `it("HEAD trả cùng status và header như GET, không body")`.
  - `it("POST tới /knowledge/x vẫn đi đường cũ")`.
- [ ] **Step 2: Chạy** `npx vitest run apps/worker/test/seoPages.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `applyMeta` (hàm thoát HTML nhỏ nằm trong `rewrite.ts`) và nối vào `index.ts` theo Interfaces.
- [ ] **Step 4: Chạy** `npx vitest run apps/worker` — Expected: PASS, gồm `csp.test.ts` và `routing.test.ts`.
- [ ] **Step 5: Commit** `feat(worker): add page metadata to public HTML`.

---

### Task 3: `sitemap.xml` và `robots.txt`

**Files:**
- Create: `apps/worker/src/seo/sitemap.ts`
- Modify: `apps/worker/src/index.ts` (hai route đặt trước `app.all("*")`)
- Test: `apps/worker/test/sitemap.test.ts` (mới)

**Interfaces:**
- Consumes: `appOrigin` từ `../http/security` (cho route, không cho hai hàm).
- Produces: `sitemapXml(db: D1Database, origin: string): Promise<string>` — XML `urlset` gồm `<origin>/`, `<origin>/knowledge` và mỗi bài published `<origin>/knowledge/<slug>` kèm `<lastmod>` là `updated_at` dạng ISO 8601, xếp theo `published_at DESC, id`; mọi giá trị được thoát XML. `robotsTxt(origin: string): string` — `User-agent: *`, `Allow: /`, dòng trống, `Sitemap: <origin>/sitemap.xml` (không có dòng `Disallow`). Route `GET /sitemap.xml` trả `application/xml; charset=utf-8`, `GET /robots.txt` trả `text/plain; charset=utf-8`, cả hai kèm `Cache-Control: public, max-age=300`.

- [ ] **Step 1: Viết test lỗi** trong `sitemap.test.ts`:
  - `it("sitemap có trang chủ, /knowledge và mỗi bài published, có lastmod ISO")`: lấy các `<loc>` bằng regex; xếp theo bài mới publish trước.
  - `it("không có bản nháp, bài unpublish, hay chữ của bản nháp")` (Review Focus 1): bài `draft`, bài published có bản nháp tên `DRAFT TITLE` (slug của bản nháp `draft-slug` cũng không có mặt).
  - `it("lưu bản nháp của bài published không đổi lastmod")`: gọi `admin("PATCH", …)` rồi đọc lại sitemap.
  - `it("origin lấy từ APP_ORIGIN, không từ Host")`: gọi với header `Host: evil.test`, mọi `<loc>` bắt đầu bằng `https://devspace.test`.
  - `it("slug lạ được thoát XML")`: chèn slug `a&b<c>` bằng SQL thô; XML hợp lệ, có `a&amp;b&lt;c&gt;`.
  - `it("sitemap rỗng: vẫn là XML hợp lệ với hai URL tĩnh")`.
  - `it("header của sitemap và robots")`: content-type, cache-control.
  - `it("robots.txt cho phép crawl, không chặn /api, có Sitemap")`: body bằng đúng chuỗi mong đợi; không chứa `Disallow`.
  - `it("API và sitemap không đi qua ASSETS")`: `ASSETS.fetch` không được gọi.
- [ ] **Step 2: Chạy** `npx vitest run apps/worker/test/sitemap.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `sitemap.ts` và hai route; thêm `shortcut:` về giới hạn 50.000 URL trong `sitemapXml`.
- [ ] **Step 4: Chạy** `npx vitest run apps/worker` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(worker): add sitemap.xml and robots.txt`.

---

### Task 4: `X-Robots-Tag` cho API và README

**Files:**
- Modify: `apps/worker/src/index.ts`, `README.md`
- Test: `apps/worker/test/security.test.ts` hoặc `apps/worker/test/routing.test.ts` (thêm case)

**Interfaces:**
- Produces: middleware cho `/api/*` đặt `X-Robots-Tag: noindex` trên mọi response, gồm 404, 4xx và lỗi 500 của `onError`.

- [ ] **Step 1: Viết test lỗi:** `it.each(["/api/v1/knowledge", "/api/v1/categories", "/api/v1/knowledge/khong-co", "/api/v1/nope", "/api/v1/admin/knowledge", "/api/v1/auth/me"])("%s gửi X-Robots-Tag: noindex")` (admin không cookie vẫn 401 nhưng có header); và `it("trang HTML thường không có X-Robots-Tag")` cho `/knowledge`.
- [ ] **Step 2: Chạy** test vừa viết — Expected: FAIL.
- [ ] **Step 3: Implement** middleware (`app.use("/api/*", …)`, đặt header sau `await next()` như `noStore`). Cập nhật README: dòng trạng thái giai đoạn (6c: có SEO), mục "SEO" mô tả meta, `noindex` ở đâu, sitemap, robots, cách xem meta (`curl -s localhost:8787/knowledge/<slug>`), giới hạn đã chấp nhận (nội dung bài chỉ có sau khi chạy JS) và lưu ý mỗi lần bài đổi trạng thái thì cache trình duyệt 60 giây của API không áp dụng cho trang HTML (trang HTML luôn `no-cache`).
- [ ] **Step 4: Chạy toàn bộ** `npm run lint && npm run typecheck && npm test` — Expected: không lỗi; mọi test qua (532 cũ + test mới).
- [ ] **Step 5: Commit** `feat(worker): keep the API out of search engines and document SEO`.

---

## Self-review

- **Spec coverage:** §11 meta qua `HTMLRewriter` cho `/`, `/knowledge`, `/knowledge/:slug`, `/tools`; `seo_title`/`title` và `seo_description`/`summary`/mặc định; 404 + `noindex` cho slug lạ; `noindex` cho `/admin`, `/settings`, trang kết quả; sitemap và robots; `X-Robots-Tag` cho API → Task 1–4. §16: "HTML trả về của bài published có title và Open Graph đúng", "Visitor không đọc được bản nháp qua … sitemap hay meta" → Task 2–3. `/tools/:slug` và tool trong sitemap chờ giai đoạn 7 (nêu ở Phạm vi).
- **Nhất quán tên:** `PageMeta`, `resolvePageMeta`, `applyMeta`, `sitemapXml`, `robotsTxt`, `DEFAULT_DESCRIPTION` dùng đồng nhất.
- **Tỷ lệ:** chỉ chữ ký, giá trị spec và assertion; thân hàm do người thực hiện viết.
