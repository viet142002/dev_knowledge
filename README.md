# DevSpace

Không gian làm việc cá nhân cho developer: thư viện kiến thức công khai và bộ công cụ chạy trong trình duyệt.

Hiện ở giai đoạn 2/8 (đăng nhập): domain rule, schema D1, Worker phục vụ SPA rỗng, đăng nhập owner bằng GitHub.

- [Yêu cầu (FRD)](docs/FRD.md)
- [Thiết kế](docs/superpowers/specs/2026-11-30-devspace-design.md)

## Yêu cầu

- Node `>=20.19` và npm 10.

Node 20 đã hết hỗ trợ từ 30/04/2026. Để chạy trên Node 20, `wrangler` được ghim ở `4.86.0` và `@cloudflare/vitest-pool-workers` ở `0.15.1`. `npm audit` báo lỗ hổng ở các công cụ phát triển này (`npm audit --omit=dev` để xem riêng phần chạy thật). Không mở dev server ra mạng ngoài. Nên nâng Node trước khi deploy production.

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
3. Chạy `npm run dev:worker` rồi mở `http://localhost:8787/api/v1/auth/github`.

Nếu dùng Vite dev server thì đổi `APP_ORIGIN` và hai URL của OAuth App sang cổng 5173. Production dùng một OAuth App riêng (giai đoạn 8).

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
