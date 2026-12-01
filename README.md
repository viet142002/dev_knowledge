# DevSpace

Không gian làm việc cá nhân cho developer: thư viện kiến thức công khai và bộ công cụ chạy trong trình duyệt.

Hiện ở giai đoạn 5/8 (Markdown và editor): ai cũng đọc được bài đã publish tại `/knowledge`, `/knowledge/<slug>` và `/favorites`; owner quản lý bài, category và tag tại `/admin`; đăng nhập owner bằng GitHub; layout, điều hướng và theme. Chưa có search và tool.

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

| Public (không cần đăng nhập, cache trình duyệt 60 giây) | Nội dung |
|---|---|
| `GET /knowledge` | Bài đã publish; lọc `type`, `category`, `tag` (lặp được), `language`, `favorite`; `sort`, `page`, `pageSize`. `q` chưa có tác dụng tới giai đoạn 6 |
| `GET /knowledge/:slug` | Một bài đã publish |
| `GET /categories`, `GET /tags` | Danh sách |

Endpoint `/admin/...` (bài, trạng thái, category, tag) cần cookie session; request ghi cần thêm header `Origin` khớp `APP_ORIGIN`. Mỗi lần ghi bài gửi kèm `updatedAt` đang biết, lệch thì trả 409.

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

## Cấu trúc

| Package | Nội dung | Được phụ thuộc |
|---|---|---|
| `packages/shared` | Hằng số, kiểu dùng chung, xử lý text và slug | không |
| `packages/core` | Entity, rule, domain error | `shared` |
| `apps/worker` | Cloudflare Worker (Hono), schema và migration D1 | `core`, `shared` |
| `apps/web` | React + Vite | `shared` |
