# DevSpace – Thiết kế

Ngày: 2026-11-30
Nguồn yêu cầu: [FRD](../../FRD.md)
Trạng thái: chờ duyệt

Tài liệu này bổ sung và sửa FRD. Chỗ nào hai bên khác nhau thì theo tài liệu này. Mục đánh dấu **(đề xuất)** là quyết định do người soạn tự đưa ra, cần được duyệt.

## 1. Mục đích

DevSpace là không gian làm việc cá nhân của một developer: thư viện kiến thức kỹ thuật công khai và bộ công cụ chạy trong trình duyệt. Một owner quản lý, ai cũng đọc được. Chi phí hạ tầng 0 đồng trong quota Cloudflare Free.

## 2. Mục tiêu, ngoài phạm vi, điều phải tránh

**Mục tiêu**

- Lưu, phân loại và tìm lại nhanh kiến thức, kể cả thứ chỉ nằm trong code.
- Trang đọc kiểu documentation.
- JSON Formatter, String Compare, JWT Decoder chạy hoàn toàn ở client.
- Bài đã publish có title, description và Open Graph riêng.

**Ngoài phạm vi:** toàn bộ §1.3 của FRD; SSR; lịch sử phiên bản; autosave; upload ảnh; ảnh Open Graph riêng; redirect khi đổi slug; related content và previous/next; các tool ở §5.4.

**Điều phải tránh**

- Bản nháp lộ ra công khai.
- Input của tool rời khỏi trình duyệt.
- Mất nội dung do ghi đè hoặc rời trang.
- Phát sinh chi phí.

## 3. Ràng buộc

- Workers Free: 100.000 request/ngày, 10 ms CPU/request, bundle 3 MB sau nén.
- D1 Free: 500 MB mỗi database, 50 query mỗi lần Worker chạy, Time Travel 7 ngày.
- D1 không export được database có virtual table.
- Stack theo §8.1 của FRD.
- Domain và Application không phụ thuộc Cloudflare.

## 4. Các phương án đã cân nhắc

| Chủ đề | Phương án | Được / mất | Chọn |
|---|---|---|---|
| Render và SEO | A. React Router SSR | HTML đủ nội dung; phải đổi sang SSR, tốn CPU | |
| | B. Next.js (OpenNext hoặc vinext) | Metadata sẵn; đổi stack, dễ chạm trần Free | |
| | C. SPA React + Vite, Worker chèn meta | Nhẹ, giữ stack; nội dung bài không có trong HTML | **C** – chủ sản phẩm chọn giữ React như ban đầu |
| Đăng nhập | Mật khẩu | Khó hash đủ mạnh trong 10 ms CPU | |
| | GitHub OAuth | Không lưu mật khẩu; phụ thuộc GitHub | **GitHub OAuth** |
| Sửa bài đã publish | Lưu là live | Đơn giản; người đọc thấy bài dở | |
| | Bản nháp riêng | Thêm một bảng | **Bản nháp riêng** |
| Tìm kiếm | Chỉ title, summary, category, tag | Đơn giản; sót nội dung | |
| | Toàn văn, không dấu (FTS5) | Phải chuẩn hóa text, backup phức tạp hơn | **FTS5** |

## 5. Cấu trúc dự án (đề xuất)

Monorepo npm workspaces, chạy trên Node 20:

| Package | Nội dung | Được phụ thuộc |
|---|---|---|
| `packages/shared` | Zod schema, kiểu API, `normalizeText`, tạo slug, metadata của tool | không |
| `packages/core` | Entity, rule, domain error, use case, repository interface | `shared` |
| `apps/worker` | Route Hono, middleware, repository D1/Drizzle, OAuth, chèn meta | `core`, `shared` |
| `apps/web` | React, các module Knowledge, Tools, Search, Auth, Admin, Settings | `shared` |

Chỉ tạo lớp khi có việc thật cho nó. Không thêm lớp chỉ chuyển tiếp lời gọi.

Một Worker phục vụ cả API và static assets (bản build của `apps/web`). Cấu hình `not_found_handling = "single-page-application"` và `run_worker_first = ["/*", "!/assets/*"]`.

## 6. Dữ liệu

Thời gian lưu dạng integer epoch milliseconds (UTC). ID là UUID dạng text.

- **`knowledge_items`**: các field ở §4.2 trừ `tags`. `status` là `draft` hoặc `published`. `slug` unique. `category_id` được null. `language` là ngôn ngữ lập trình, tùy chọn, chọn từ danh sách cố định trong `shared`.
- **`knowledge_drafts`**: `knowledge_id` (PK, FK, cascade), `payload` (JSON mọi field sửa được, gồm tag ID), `updated_at`.
- **`categories`**: `id`, `name`, `slug` unique, `parent_id`, `description`, `icon` (tên icon Lucide), `sort_order`.
- **`tags`**: `id`, `name`, `slug` unique.
- **`knowledge_tags`**: `knowledge_id`, `tag_id`, cascade cả hai phía.
- **`sessions`**: `token_hash` (PK), `expires_at`, `created_at`.
- **`knowledge_fts`**: virtual table FTS5 gồm `knowledge_id` (UNINDEXED), `title`, `summary`, `body`. Tạo bằng migration SQL viết tay.

Index: `(status, published_at)`, `(status, updated_at)`, `category_id`, `knowledge_tags.tag_id`.

### Quy tắc (đề xuất)

- Slug tự sinh từ title (bỏ dấu, `đ` thành `d`), sửa được. Trùng với bài hoặc bản nháp khác thì trả 409, kiểm tra cả khi Save và khi Publish.
- Mỗi lần Save cần `title`, `slug`, `type`; các field khác được để trống.
- Publish cần `title`, `slug`, `type`, `content_markdown` không rỗng.
- Giới hạn `content_markdown` 100 KB (byte UTF-8, vượt thì trả 413), để chuẩn hóa text nằm trong giới hạn CPU. Đo lại khi triển khai.
- Category sâu tối đa 3 cấp, không cho tạo vòng. Xóa bị chặn (409) khi còn category con, còn bài hoặc còn bản nháp tham chiếu.
- Xóa tag thì gỡ khỏi mọi bài. Tag ID không còn tồn tại trong bản nháp bị bỏ qua khi publish.
- Xóa bài là xóa hẳn (có hộp xác nhận), kèm bản nháp, tag link và dòng search.
- Giữ sáu type ở §4.1.

## 7. Vòng đời nội dung

- **Bài chưa publish:** Save ghi thẳng vào `knowledge_items`.
- **Bài đã publish:** Save ghi vào `knowledge_drafts`. Người đọc vẫn thấy bản cũ.
- **Publish:** lưu thay đổi đang có, chép bản nháp sang `knowledge_items`, cập nhật tag và search, xóa bản nháp, tất cả trong một `db.batch`. `published_at` giữ ngày publish đầu tiên. Slug mới có hiệu lực từ lúc này, URL cũ trả 404.
- **Discard changes:** xóa bản nháp.
- **Unpublish:** gộp bản nháp (nếu có) vào bài, chuyển `status` thành `draft`, xóa khỏi search.
- **Favorite:** ghi thẳng vào `knowledge_items`, không đi qua bản nháp, không đổi `updated_at`.
- **Chống ghi đè (đề xuất):** request ghi gửi kèm `updatedAt` đang biết (của bản nháp nếu có). Không khớp thì trả 409, editor giữ nguyên nội dung và báo người dùng.
- **Lưu:** nút Save hoặc Ctrl/Cmd+S. Cảnh báo khi rời trang chưa lưu (`beforeunload` và router blocker).

## 8. Đăng nhập và bảo mật

### Luồng GitHub OAuth

1. `GET /api/v1/auth/github` đặt cookie tạm 10 phút chứa `state` và PKCE verifier, rồi chuyển sang GitHub, không xin scope.
2. `GET /api/v1/auth/github/callback` kiểm tra `state`, đổi code lấy token, gọi `GET https://api.github.com/user`.
3. `id` dạng số khớp `OWNER_GITHUB_ID` thì tạo session và chuyển về `/admin`. Không khớp thì trả 403, không tạo session.
4. GitHub token không được lưu.

- Session token ngẫu nhiên 32 byte, D1 chỉ lưu SHA-256, hết hạn cố định sau 7 ngày. Logout xóa dòng. Session hết hạn được dọn khi đăng nhập.
- Cookie `__Host-session`: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`.
- Mọi request `POST`, `PUT`, `PATCH`, `DELETE` phải có `Origin` khớp biến cấu hình `APP_ORIGIN`.
- Secret: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `OWNER_GITHUB_ID`. Local dùng `.dev.vars` (không commit). Hai OAuth App cho local và production.
- Bỏ `POST /auth/login` và login rate limiting của FRD vì không còn mật khẩu.

### Nội dung và trình duyệt (đề xuất)

- `react-markdown` không dùng `rehype-raw`; raw HTML không được render.
- Link chỉ cho `http`, `https`, `mailto`, đường dẫn tương đối và anchor. `source_url` chỉ `http`/`https`.
- Ảnh ngoài chỉ qua `https`.
- CSP cho mọi trang HTML: `default-src 'self'`, `script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' https: data:`, `connect-src 'self'`. Script chọn theme đặt ở file riêng. Shiki dùng JavaScript regex engine để không cần WASM.
- Không thêm analytics hoặc script bên thứ ba.
- Mọi input API validate bằng Zod. Query qua Drizzle hoặc bind parameter.

## 9. API

Tiền tố `/api/v1`.

| Nhóm | Endpoint |
|---|---|
| Public | `GET /knowledge`, `GET /knowledge/:slug`, `GET /categories`, `GET /tags` |
| Auth | `GET /auth/github`, `GET /auth/github/callback`, `POST /auth/logout`, `GET /auth/me` |
| Admin knowledge | `GET /admin/knowledge`, `GET /admin/knowledge/:id`, `POST /admin/knowledge`, `PATCH /admin/knowledge/:id`, `DELETE /admin/knowledge/:id` |
| Admin trạng thái | `POST /admin/knowledge/:id/publish`, `POST /admin/knowledge/:id/unpublish`, `DELETE /admin/knowledge/:id/draft`, `PUT /admin/knowledge/:id/favorite` |
| Admin phân loại | `POST /admin/categories`, `PATCH` và `DELETE /admin/categories/:id`, `PUT /admin/categories/reorder`, `POST /admin/tags`, `PATCH` và `DELETE /admin/tags/:id` |
| Admin search | `POST /admin/search/reindex` |

- `GET /knowledge` nhận `q`, `type`, `category` (slug, gồm cả con), `tag` (lặp lại được, bài phải có đủ), `language`, `favorite`, `sort`, `page`, `pageSize` (mặc định 20, tối đa 50). `sort`: `published` (mặc định), `updated`, `title`. Có `q` thì xếp theo độ liên quan.
- Trả về `{ items, page, pageSize, total }`. List không kèm `content_markdown`.
- API public chỉ trả bài `published`. Slug của bản nháp trả 404 như không tồn tại.
- `GET /admin/knowledge` lọc được `status`; `q` ở đây chỉ tìm theo title. `GET /admin/knowledge/:id` trả phiên bản đang sửa (bản nháp nếu có) và cờ `hasDraft`.
- Lỗi: `{ "error": { "code", "message", "fields?" } }` với 400, 401, 403, 404, 409, 413.
- Mỗi request dùng dưới 50 query D1; ghi nhiều dòng thì gộp câu lệnh.

**Cache (đề xuất):** API public gửi `Cache-Control: public, max-age=60`, không dùng edge cache. Bài vừa unpublish có thể còn hiện tối đa 60 giây ở trình duyệt đã đọc nó. API auth và admin gửi `no-store`.

## 10. Tìm kiếm

- `normalizeText` (trong `shared`): NFD, bỏ dấu kết hợp, `đ` thành `d`, chữ thường. Thêm các phần tách từ camelCase bên cạnh từ gốc (`useDebounce` thành `usedebounce use debounce`) để gõ `debounce` vẫn ra.
- Dùng cùng hàm cho text đưa vào index và cho query. Mỗi từ trong query được bọc ngoặc kép và thêm `*`; nhiều từ nghĩa là phải khớp tất cả. Query rỗng sau chuẩn hóa thì bỏ qua `q`.
- Index chỉ chứa bài `published`: title, summary, toàn bộ Markdown (gồm code). Xếp hạng `bm25`, title nặng hơn summary, summary nặng hơn body.
- Command palette (Ctrl/Cmd+K, `cmdk`): knowledge lấy từ API (debounce); tool, category, tag và trang lọc ở client bằng `normalizeText`.
- `/knowledge?q=` là trang kết quả đầy đủ.

### Reindex và backup

`POST /admin/search/reindex` xử lý 10 bài mỗi lần và trả `cursor`. Nút "Rebuild search index" trong trang admin gọi lặp tới khi hết.

Backup (script có hướng dẫn trong README): xóa `knowledge_fts`, chạy `wrangler d1 export`, tạo lại bảng, bấm Rebuild. Search không chạy trong khoảng này.

## 11. SEO

- Với request trang, Worker lấy `index.html` từ assets và dùng `HTMLRewriter` đặt `title`, description, canonical, `og:title`, `og:description`, `og:type`, `og:url`.
- Áp dụng cho trang chủ, `/knowledge`, `/knowledge/:slug`, `/tools`, `/tools/:slug`. Bài viết dùng `seo_title` hoặc `title`; `seo_description` hoặc `summary` hoặc mô tả mặc định.
- Slug không tồn tại hoặc chưa publish: trả SPA với status 404 và `noindex`.
- `/admin`, `/settings` và trang kết quả tìm kiếm: `noindex`.
- `/sitemap.xml` sinh từ bài published và tool đang bật. `robots.txt` cho phép crawl, không chặn `/api` vì crawler cần gọi API để render. Response API gửi `X-Robots-Tag: noindex`.
- Giới hạn đã chấp nhận: bot mạng xã hội thấy meta; nội dung bài chỉ có sau khi chạy JavaScript.

## 12. Giao diện

| Route | Nội dung |
|---|---|
| `/` | Giới thiệu, bài mới, tool |
| `/knowledge` | Danh sách, filter, tìm kiếm (filter nằm trong query string) |
| `/knowledge/:slug` | Trang đọc: breadcrumb theo chuỗi category, metadata, TOC, anchor, copy code, nguồn |
| `/favorites` | Bài published được owner đánh dấu |
| `/tools`, `/tools/:slug` | Danh sách và từng tool |
| `/settings` | Theme: Light, Dark, System |
| `/admin/...` | Dashboard, danh sách bài, editor, category, tag |

- **(đề xuất)** Favorites là danh sách chọn lọc của owner, visitor xem được, chỉ owner đổi được. Link Admin chỉ hiện khi đã đăng nhập; owner vào `/admin` để đăng nhập.
- **(đề xuất)** "Getting Started" là bài có slug `getting-started`; chưa publish thì ẩn link.
- Layout theo §3.2. Theme và recent tools lưu ở `localStorage`.
- Editor: CodeMirror 6; chế độ sửa, preview, split; toolbar bold, italic, heading, link, list, table, code block kèm chọn ngôn ngữ. Preview dùng chung renderer với trang đọc.
- Markdown theo §4.7. Shiki chạy ở client, nạp lười, chỉ gồm ngôn ngữ trong danh sách cố định; ngôn ngữ khác hiển thị text thường.
- Tool và editor được lazy-load.
- Ngôn ngữ giao diện: tiếng Anh. Nội dung bài viết bằng ngôn ngữ nào cũng được. **(đề xuất)**

## 13. Developer Tools

Registry theo §5.1. Metadata (không gồm component) nằm ở `shared` để Worker dùng cho meta và sitemap. Nhóm không có tool nào đang bật thì ẩn.

Chung: bố cục input/output, Copy, Clear, Reset (về tùy chọn mặc định), Ctrl/Cmd+Enter chạy hành động chính, báo lỗi tại chỗ. Input không gửi đi, không lưu, không đưa vào URL. Recent tools chỉ lưu ID tool.

| Tool | Chi tiết **(đề xuất)** cho thư viện và giới hạn |
|---|---|
| JSON Formatter | Dùng `jsonc-parser` ở chế độ JSON chuẩn. Format và minify theo token, giữ nguyên số lớn và key trùng. Lỗi hiện dòng, cột. Giới hạn 2 MB. |
| String Compare | `diff`; side-by-side, inline; tùy chọn bỏ qua whitespace, hoa thường, line ending chỉ ảnh hưởng so sánh, hiển thị giữ bản gốc. Giới hạn 500 KB mỗi bên. |
| JWT Decoder | `jose` (`decodeJwt`, `decodeProtectedHeader`). Hiện `iat`, `nbf`, `exp` theo giờ local và UTC, cảnh báo hết hạn, ghi rõ chưa xác minh chữ ký. |

## 14. Yêu cầu phi chức năng (đề xuất)

- Hai phiên bản mới nhất của Chrome, Edge, Firefox, Safari. Rộng từ 360 px.
- Dùng được bằng bàn phím, form có label, tương phản đạt WCAG AA.
- JavaScript tải ban đầu dưới 250 KB gzip (không tính editor, highlighter, tool).
- Worker nằm trong 10 ms CPU; đo trên bản deploy với bài 100 KB cho publish, reindex và trang có chèn meta.
- Lỗi API và lỗi mạng hiện thông báo có nút thử lại.

## 15. Kiểm thử và triển khai (đề xuất)

- Vitest: rule và use case với repository in-memory; `normalizeText`, slug; logic của ba tool.
- Worker integration test với D1 local (`@cloudflare/vitest-pool-workers`): auth, CSRF, cách ly bản nháp, publish, search, chèn meta.
- Component test cho renderer Markdown (XSS) và cảnh báo chưa lưu.
- GitHub Actions chạy lint, typecheck, test. Deploy thủ công: apply migration rồi `wrangler deploy`.

## 16. Tiêu chí nghiệm thu bổ sung §16

- Visitor không đọc được bản nháp qua API, search, sitemap hay meta.
- Sửa bài đã publish và bấm Save thì trang public không đổi cho tới khi Publish.
- Tài khoản GitHub khác owner không tạo được session; request ghi sai `Origin` bị từ chối.
- Gõ không dấu tìm ra bài tiếng Việt; gõ `debounce` ra bài chỉ có `useDebounce` trong code.
- Markdown chứa `<script>` hoặc link `javascript:` không chạy.
- Nhập số `12345678901234567890` vào JSON Formatter giữ nguyên sau format.
- Dùng ba tool không phát sinh request chứa input.
- HTML trả về của bài published có title và Open Graph đúng.
- Light, Dark, System đều hoạt động.

## 17. Thứ tự triển khai

Mỗi giai đoạn có plan riêng và chạy được khi xong.

1. Foundation: monorepo, cấu hình Cloudflare, domain, migration, CI.
2. Auth: GitHub OAuth, session, CSRF.
3. Documentation shell: layout, điều hướng, theme.
4. Knowledge management: API, category, tag, vòng đời nội dung, trang admin.
5. Rendering và editor: Markdown, highlight, TOC, CodeMirror.
6. Search và SEO.
7. Ba developer tool.
8. Hoàn thiện: favorites, recent tools, responsive, hiệu năng, deploy production.

## 18. Phần để người xây dựng quyết định

Bố cục chi tiết và style trong khuôn §3, chia component, cấu hình lint và build, tên hàm và file, nội dung thông báo.
