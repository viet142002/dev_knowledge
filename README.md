# DevSpace

Không gian làm việc cá nhân cho developer: thư viện kiến thức công khai và bộ công cụ chạy trong trình duyệt.

Hiện ở giai đoạn 6/8 (tìm kiếm và SEO): ai cũng đọc được bài đã publish tại `/knowledge`, `/knowledge/<slug>` và `/favorites`; trang giới thiệu ở `/about`; owner quản lý bài, category và tag tại `/admin`; đăng nhập owner bằng GitHub; layout, điều hướng và theme. Có ô tìm, command palette và SEO; chưa có tool.

- Bài publish với slug `getting-started` hiện thành link "Getting Started" trong điều hướng Knowledge.
- Icon của category chọn trong danh sách ở `apps/web/src/modules/knowledge/categoryIcons.ts`; tên khác thì không vẽ.
- Trình duyệt cache API public 60 giây, nên bài vừa publish hay unpublish có thể đổi chậm tới 60 giây.
- Bài viết bằng Markdown (GFM). Raw HTML hiện thành chữ, không được render. Link chỉ nhận `http`, `https`, `mailto`, đường dẫn tương đối và anchor; link ngoài mở tab mới. Ảnh chỉ nhận `https` hoặc cùng origin.
- Khối code có nút Copy và được tô màu cho các ngôn ngữ trong `PROGRAMMING_LANGUAGES` (cả tên tắt như `ts`, `sh`, `yml`); ngôn ngữ khác hiện chữ thường.
- Bài có từ 2 heading (H1–H3) có mục lục. Anchor của heading là `#h-` cộng tiêu đề không dấu.
- Editor có ba chế độ Edit, Split, Preview và toolbar chèn định dạng (bỏ bằng Ctrl/Cmd+Z).

- [Yêu cầu (FRD)](docs/FRD.md)
- [Thiết kế](docs/superpowers/specs/2026-11-30-devspace-design.md)

## Yêu cầu

- Node `>=24.15` và npm 11 (`.nvmrc`).

## Chạy ở local

```bash
npm install
npm run db:migrate:local -w @devspace/worker
npm run build
```

Sau đó chạy ở hai terminal:

```bash
npm run dev:worker   # http://localhost:8787
```

```bash
npm run dev:web      # http://localhost:5173, proxy /api sang 8787
```

## Đăng nhập ở local

1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App. Homepage URL `http://localhost:8787`, Authorization callback URL `http://localhost:8787/api/v1/auth/github/callback`.
2. Copy `apps/worker/.dev.vars.example` thành `apps/worker/.dev.vars` rồi điền Client ID, Client secret và `OWNER_GITHUB_ID` (field `id` ở `https://api.github.com/users/<username>`). Không commit file này.
3. Chạy `npm run dev:worker`, mở `http://localhost:8787/admin` rồi bấm "Sign in with GitHub".
4. Sau khi đăng nhập, `/admin` có dashboard, danh sách bài, editor (Ctrl/Cmd+S để lưu), category và tag. Hết phiên khi đang sửa thì đăng nhập lại ở tab mới rồi lưu tiếp.

Nếu dùng Vite dev server thì đổi `APP_ORIGIN` và hai URL của OAuth App sang cổng 5173. Production dùng một OAuth App riêng (giai đoạn 8).

## API

Tiền tố `/api/v1`. Kiểu request và response ở `packages/shared/src/api.ts`.

Phía web (`apps/web/src/api/`) mọi lời gọi đi qua một đường: `httpClient.ts` (timeout đọc 15 giây, ghi 30 giây; chỉ `GET` được thử lại tối đa 2 lần khi lỗi mạng, timeout, 429, 502, 503, 504; hủy được bằng `AbortSignal`) → `services/*` (hàm có kiểu) → `queries.ts` (`queryOptions`, key ở `queryKeys.ts`). Đường dẫn chỉ khai báo ở `endpoints.ts`. Ghi không bao giờ tự thử lại vì đã có kiểm tra phiên bản `updatedAt`; `test/architecture.test.ts` giữ ranh giới này.

| Public (không cần đăng nhập, cache trình duyệt 60 giây) | Nội dung |
|---|---|
| `GET /knowledge` | Bài đã publish; lọc `type`, `category`, `tag` (lặp được), `language`, `favorite`; `q`; `sort`, `page`, `pageSize`. Có `q` thì xếp theo độ liên quan, bỏ qua `sort` |
| `GET /knowledge/:slug` | Một bài đã publish |
| `GET /categories`, `GET /tags` | Danh sách |

Endpoint `/admin/...` (bài, trạng thái, category, tag, `POST /admin/search/reindex`) cần cookie session; request ghi cần thêm header `Origin` khớp `APP_ORIGIN`. Mỗi lần ghi bài gửi kèm `updatedAt` đang biết, lệch thì trả 409.

## Tìm kiếm

- Index (`knowledge_fts`) chỉ chứa bài đã publish (title, summary, toàn bộ Markdown) và được cập nhật cùng lúc với mỗi lần ghi bài. Sửa bản nháp không đổi kết quả tìm.
- Text và query cùng được chuẩn hóa: bỏ dấu, `đ` thành `d`, chữ thường, `useDebounce` còn được tách thành `use` và `debounce`. Mỗi từ khớp theo tiền tố và phải khớp tất cả các từ.
- Giao diện: `/knowledge?q=` là trang kết quả đầy đủ (có `q` thì xếp theo độ liên quan, không chọn Sort). Ctrl/Cmd+K hoặc nút Search ở header mở command palette: bài lấy từ API sau khi gõ xong 250 ms, category, tag và trang lọc ngay trên trình duyệt (cũng không dấu); dòng "Search for …" dẫn tới trang kết quả. Palette chưa có nhóm Tools tới giai đoạn 7.
- Nút "Rebuild search index" ở `/admin` dựng lại toàn bộ index (10 bài mỗi request). Bấm một lần sau khi nâng cấp lên giai đoạn 6a (bài đã publish từ trước chưa có trong index), và sau khi khôi phục database hoặc khi nghi index lệch. Nếu một lượt bị dừng giữa chừng thì index còn thiếu bài cho tới khi bấm lại và chạy hết.
- Backup: xóa bảng `knowledge_fts`, chạy `wrangler d1 export`, tạo lại bảng bằng câu `CREATE VIRTUAL TABLE` trong `apps/worker/migrations/0001_search_fts.sql`, rồi bấm Rebuild. Search không chạy trong khoảng này.

## SEO

- Worker đặt `title`, description, canonical và Open Graph vào HTML của `/`, `/about`, `/knowledge`, `/knowledge/<slug>` và `/tools` (bài dùng `seo_title`/`seo_description` nếu có). Xem thử: `curl -s http://localhost:8787/knowledge/<slug>`.
- Slug không tồn tại hoặc chưa publish: trang SPA với status 404 và `noindex`. `/admin`, `/settings` và `/knowledge?q=` cũng `noindex`. Mọi response `/api/*` gửi `X-Robots-Tag: noindex`.
- `/sitemap.xml` liệt kê trang chủ, `/about`, `/knowledge` và bài đã publish; `/robots.txt` cho phép crawl và trỏ tới sitemap. URL tuyệt đối lấy từ `APP_ORIGIN`, nên đặt đúng giá trị khi deploy.
- Trang có meta (`/`, `/about`, `/knowledge`, `/knowledge/<slug>`, `/tools`, `/admin`, `/settings`) luôn `no-cache` và không có ETag, vì cùng một shell phục vụ mọi trang; trang khác giữ header của shell. Cache 60 giây chỉ áp dụng cho API public.
- Giới hạn đã chấp nhận: bot mạng xã hội thấy meta, nội dung bài chỉ có sau khi chạy JavaScript. Tool và `/tools/<slug>` vào meta và sitemap ở giai đoạn 7.

## Kiểm tra

```bash
npm run lint
npm run typecheck
npm test             # build web rồi chạy toàn bộ test
```

Sửa `apps/worker/src/db/schema.ts` xong thì sinh migration:

```bash
npm run db:generate -w @devspace/worker
```

## Deploy

Push tag `v*` trỏ tới commit trên `main` thì `.github/workflows/deploy.yml` chạy kiểm tra, apply migration D1 rồi `wrangler deploy`.

Cấu hình một lần ở GitHub → Settings → Secrets and variables → Actions:

- Secret `CLOUDFLARE_API_TOKEN`: token từ template "Edit Cloudflare Workers", thêm quyền Account → D1 → Edit.
- Secret `CLOUDFLARE_ACCOUNT_ID`.
- Variable `D1_DATABASE_ID`: id của database `devspace`.

Secret của Worker (`APP_ORIGIN`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `OWNER_GITHUB_ID`) đặt trên Cloudflare, không đặt trên GitHub.

## Cấu trúc

| Package | Nội dung | Được phụ thuộc |
|---|---|---|
| `packages/shared` | Hằng số, kiểu dùng chung, xử lý text và slug | không |
| `packages/core` | Entity, rule, domain error | `shared` |
| `apps/worker` | Cloudflare Worker (Hono), schema và migration D1 | `core`, `shared` |
| `apps/web` | React + Vite | `shared` |
