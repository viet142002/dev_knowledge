# DevSpace Auth Implementation Plan (giai đoạn 2/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Owner đăng nhập được bằng GitHub, session lưu ở D1, mọi request ghi bị chặn nếu sai `Origin`, `/api/v1/admin/*` chỉ owner vào được.

**Architecture:** Toàn bộ auth nằm trong `apps/worker` (không thêm lớp ở `core`). `src/http/` giữ lỗi API và middleware chung (no-store, Origin); `src/auth/` giữ crypto, session D1, GitHub OAuth và route. `src/index.ts` chỉ ghép middleware và route.

**Tech Stack:** Hono 4.13 (`hono/cookie`, `hono/utils/encode`), Drizzle ORM 0.45, D1, WebCrypto, Zod 4, Wrangler 4.86.0, Vitest 4.1 với `@cloudflare/vitest-pool-workers` 0.15.1.

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§8, §9, §15, §16)

## Global Constraints

- Chỉ dùng npm và Node 20 đã cài (`>=20.19`). Không cài pnpm, không nâng Node. `typescript` giữ `~6.0.3`.
- Ghim chính xác `wrangler@4.86.0` và `@cloudflare/vitest-pool-workers@0.15.1`. Dependency mới duy nhất được thêm là `zod@^4` cho `@devspace/worker`.
- `.dev.vars` không được commit. Không ghi giá trị secret thật vào bất kỳ file nào được commit. GitHub token không được lưu, không được log.
- GitHub OAuth không xin scope. Có `state` và PKCE `S256`.
- Owner xác định bằng `id` dạng số của GitHub khớp `OWNER_GITHUB_ID`. Không khớp: 403, không tạo session.
- Session token ngẫu nhiên 32 byte, D1 chỉ lưu SHA-256, hết hạn cố định 7 ngày (không gia hạn). Logout xóa dòng. Session hết hạn được dọn khi đăng nhập.
- Cookie `__Host-session`: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`. Cookie tạm cho OAuth sống 10 phút.
- Request ghi (`POST`, `PUT`, `PATCH`, `DELETE`) phải có `Origin` khớp `APP_ORIGIN`.
- API auth và admin gửi `Cache-Control: no-store`.
- Lỗi API: `{ "error": { "code", "message", "fields?" } }`. Thông báo lỗi bằng tiếng Anh.
- Thời gian là integer epoch milliseconds. Query qua Drizzle hoặc bind parameter.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. `APP_ORIGIN` thiếu, rỗng hoặc không phải URL `http(s)` (ví dụ `localhost:8787`, có origin là chuỗi `"null"`): request ghi phải bị từ chối, không được lọt khi `Origin` vắng hoặc là `null`. Test ở Task 1.
2. `Origin` gần giống (khác scheme, khác cổng, `devspace.test.evil.example`, `null`) bị 403; `APP_ORIGIN` có `/` cuối vẫn khớp. Test ở Task 1.
3. Session đúng tại mốc hết hạn, cookie rác, hoặc dùng chính hash trong D1 làm cookie: coi như chưa đăng nhập. Test ở Task 2.
4. Mở lại URL callback, bấm Cancel trên GitHub (`?error=access_denied`), cookie tạm đã hết hạn: 400, không gọi GitHub, không tạo session. Test ở Task 3.
5. GitHub trả 200 kèm `error`, trả non-2xx, hoặc `id` không phải số; request thiếu `User-Agent` (GitHub API trả 403, chỉ lộ khi chạy thật): không tạo session. Test ở Task 3.

## Quyết định của plan (spec không nêu, cần duyệt)

| Quyết định | Lý do |
|---|---|
| `GET /auth/me` luôn trả 200 `{ "authenticated": boolean }` | Visitor mở trang không sinh lỗi 401 ở console |
| Kiểm tra `Origin` cho mọi method ngoài `GET`, `HEAD`, `OPTIONS`, trên mọi đường dẫn | Chặt hơn danh sách bốn method của spec, method lạ không lọt |
| Code hoặc state sai: 400 `oauth_failed`. GitHub lỗi hoặc trả dữ liệu lạ: 500 `internal` | Không thêm status ngoài danh sách §9 cho lỗi upstream hiếm |
| `APP_ORIGIN` khai báo chung với ba secret trong `secrets.required` | `wrangler types` sinh kiểu được khi CI không có `.dev.vars`; thiếu giá trị thì từ chối ghi, không có mặc định sai |
| Gắn `requireOwner` cho `/api/v1/admin/*` ngay, dù chưa có route admin | Route thêm ở giai đoạn 4 được bảo vệ sẵn |
| Thêm Zod ngay (query của callback, JSON của GitHub) | §8 yêu cầu mọi input API validate bằng Zod |
| Không thêm index `sessions.expires_at` | Chỉ owner tạo session, bảng vài dòng; spec §6 không liệt kê index này |

## Điều kiện trước khi chạy

- Giai đoạn 1 đã ở `main`, `npm test` pass (59 test).
- Test của worker cần `apps/web/dist`. Chạy `npm run build` một lần trước khi chạy `npx vitest run apps/worker/...`.

## Cấu trúc file

| File | Trách nhiệm |
|---|---|
| `apps/worker/src/http/errors.ts` | `apiError`: một chỗ duy nhất tạo body lỗi |
| `apps/worker/src/http/security.ts` | `appOrigin`, `noStore`, `checkOrigin` |
| `apps/worker/src/auth/crypto.ts` | Token ngẫu nhiên, SHA-256 |
| `apps/worker/src/auth/session.ts` | Session D1, cookie, `requireOwner` |
| `apps/worker/src/auth/github.ts` | PKCE, URL authorize, đổi code lấy user ID |
| `apps/worker/src/auth/routes.ts` | Bốn endpoint `/api/v1/auth/*` |
| `apps/worker/src/index.ts` | `onError`, thứ tự middleware, route |
| `apps/worker/test/helpers.ts` | Env và hàm gọi app dùng chung cho test |

---

### Task 1: Lỗi API, no-store, kiểm tra Origin

**Files:**
- Create: `apps/worker/src/http/errors.ts`, `apps/worker/src/http/security.ts`, `apps/worker/.dev.vars.example`
- Modify: `apps/worker/src/index.ts`, `apps/worker/wrangler.jsonc`, `apps/worker/test/routing.test.ts`
- Test: `apps/worker/test/security.test.ts`, `apps/worker/test/helpers.ts`

**Interfaces:**
- Produces:
  - `apiError(c: Context, status: 400 | 401 | 403 | 404 | 500, code: string, message: string)` trả `c.json({ error: { code, message } }, status)` (giữ nguyên kiểu trả về của Hono, không ép về `Response`)
  - `appOrigin(env: Env): string`: `new URL(env.APP_ORIGIN).origin`; ném `Error` khi không parse được hoặc protocol khác `http:`/`https:`
  - `noStore: MiddlewareHandler<{ Bindings: Env }>`
  - `checkOrigin: MiddlewareHandler<{ Bindings: Env }>`
  - Test: `ORIGIN`, `testEnv(patch?: Partial<Env>)`, `call(path: string, init?: RequestInit, patch?: Partial<Env>)`
  - `Env` có thêm `APP_ORIGIN`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `OWNER_GITHUB_ID` (đều `string`)

- [ ] **Step 1: Khai báo cấu hình**

Thêm vào `wrangler.jsonc`:

```jsonc
// Local values come from .dev.vars; see .dev.vars.example.
"secrets": {
  "required": ["APP_ORIGIN", "GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "OWNER_GITHUB_ID"]
}
```

`.dev.vars.example`:

```ini
APP_ORIGIN=http://localhost:8787
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
OWNER_GITHUB_ID=
```

Run: `npm run typecheck -w @devspace/worker; git check-ignore apps/worker/.dev.vars apps/worker/.dev.vars.example`
Expected: typecheck qua (kể cả khi không có `.dev.vars`); `check-ignore` chỉ in `apps/worker/.dev.vars`.

- [ ] **Step 2: Viết test thất bại**

`test/helpers.ts`:

```ts
import { env } from "cloudflare:workers";
import app from "../src/index";

export const ORIGIN = "https://devspace.test";
// Override all four so a developer's .dev.vars never leaks into tests.
export const testEnv = (patch: Partial<Env> = {}) => ({
  ...env,
  APP_ORIGIN: ORIGIN,
  GITHUB_CLIENT_ID: "test-client-id",
  GITHUB_CLIENT_SECRET: "test-client-secret",
  OWNER_GITHUB_ID: "42",
  ...patch,
});
export const call = (path: string, init: RequestInit = {}, patch: Partial<Env> = {}) =>
  app.request(path, init, testEnv(patch));
```

`test/security.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { call, ORIGIN } from "./helpers";

const send = (method: string, origin?: string, patch: Partial<Env> = {}, path = "/api/v1/nope") =>
  call(path, { method, headers: origin === undefined ? {} : { Origin: origin } }, patch);
const forbidden = { error: { code: "forbidden_origin", message: "Invalid origin" } };
const internal = { error: { code: "internal", message: "Internal error" } };

afterEach(() => { vi.restoreAllMocks(); });

describe("Origin", () => {
  it.each(["POST", "PUT", "PATCH", "DELETE"])("%s đúng Origin được đi tiếp", async (method) => {
    expect((await send(method, ORIGIN)).status).toBe(404);
  });
  it.each([undefined, "null", "http://devspace.test", "https://devspace.test:8443",
    "https://devspace.test.evil.example", "https://evil.example"])("Origin %s bị 403", async (origin) => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE", "PURGE"]) {
      const res = await send(method, origin);
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual(forbidden);
    }
  });
  it("chặn cả đường dẫn ngoài API", async () => {
    expect((await send("POST", undefined, {}, "/")).status).toBe(403);
  });
  it.each(["GET", "HEAD", "OPTIONS"])("%s không cần Origin", async (method) => {
    expect((await send(method)).status).toBe(404);
  });
  it("APP_ORIGIN có / ở cuối vẫn khớp", async () => {
    expect((await send("POST", ORIGIN, { APP_ORIGIN: `${ORIGIN}/` })).status).toBe(404);
  });
  it.each([undefined, "", "devspace.test", "localhost:8787"])("APP_ORIGIN hỏng (%s) thì từ chối ghi", async (value) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const origin of [undefined, "null", ORIGIN]) {
      const res = await send("POST", origin, { APP_ORIGIN: value as string });
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual(internal);
    }
  });
});

describe("Cache-Control", () => {
  it.each(["/api/v1/auth/nope", "/api/v1/admin/nope"])("%s là no-store, kể cả khi lỗi", async (path) => {
    expect((await send("GET", undefined, {}, path)).headers.get("cache-control")).toBe("no-store");
    expect((await send("POST", undefined, {}, path)).headers.get("cache-control")).toBe("no-store");
  });
  it("API khác không bị gắn", async () => {
    expect((await send("GET")).headers.get("cache-control")).toBeNull();
  });
});

describe("lỗi không bắt được", () => {
  it("trả JSON 500, không lộ chi tiết", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const ASSETS = { fetch: async () => { throw new Error("boom-detail"); } } as unknown as Fetcher;
    const res = await call("/", {}, { ASSETS });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual(internal);
    expect(log).toHaveBeenCalled();
  });
});
```

Sửa `routing.test.ts` (request `POST` giờ cần `Origin`), thay hàm `call`:

```ts
const ORIGIN = "https://devspace.test";
const call = (path: string, method = "GET") =>
  app.request(path, { method, headers: { Origin: ORIGIN } }, { ...env, APP_ORIGIN: ORIGIN, ASSETS: assets });
```

- [ ] **Step 3: Chạy để thấy fail**

Run: `npm run build; npx vitest run apps/worker`
Expected: `security.test.ts` FAIL (nhận 404 thay vì 403/500, không có header `no-store`, 500 là text/plain). `routing.test.ts` và `schema.test.ts` PASS.

- [ ] **Step 4: Cài đặt `errors.ts`, `security.ts`, ghép vào `index.ts`**

`checkOrigin`: method `GET`, `HEAD`, `OPTIONS` đi tiếp mà không đọc `APP_ORIGIN`; còn lại header `origin` phải bằng đúng `appOrigin(c.env)`, không thì 403 như test. `noStore`: `await next()` rồi `c.header("Cache-Control", "no-store")`.

Thứ tự trong `index.ts`:
1. `app.onError`: `console.error(err)`, trả `apiError(c, 500, "internal", "Internal error")`.
2. `noStore` cho `/api/v1/auth/*` và `/api/v1/admin/*`.
3. `checkOrigin` cho `*`.
4. Catch-all `/api/*` (dùng `apiError`, giữ body 404 cũ) và `*` (assets) như hiện tại.

- [ ] **Step 5: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 6: Commit**

```bash
git add apps/worker
git commit -m "feat(worker): reject cross-origin writes and return JSON errors"
```

---

### Task 2: Session D1, `me`, `logout`, bảo vệ admin

**Files:**
- Create: `apps/worker/src/auth/{crypto.ts,session.ts,routes.ts}`
- Modify: `apps/worker/src/index.ts`
- Test: `apps/worker/test/session.test.ts`

**Interfaces:**
- Consumes: `apiError`, `call`, `sessions` từ `src/db/schema.ts`.
- Produces:
  - `crypto.ts`: `base64Url(bytes: ArrayBufferLike): string` (không padding); `randomToken(): string` (32 byte ngẫu nhiên, 43 ký tự); `sha256Hex(input: string): Promise<string>`
  - `session.ts`:
    - `createSession(db: D1Database, now: number): Promise<string>` (trả token thô)
    - `isSessionValid(db: D1Database, token: string, now: number): Promise<boolean>` (`expires_at > now`)
    - `deleteSession(db: D1Database, token: string): Promise<void>`
    - `setSessionCookie(c: Context, token: string): void`, `clearSessionCookie(c: Context): void`
    - `readSessionToken(c: Context): string | undefined`
    - `isAuthenticated(c: Context<{ Bindings: Env }>): Promise<boolean>`
    - `requireOwner: MiddlewareHandler<{ Bindings: Env }>`
  - `routes.ts`: `authRoutes = new Hono<{ Bindings: Env }>()`, mount tại `/api/v1/auth`

- [ ] **Step 1: Viết test thất bại** (`session.test.ts`)

```ts
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { sha256Hex } from "../src/auth/crypto";
import { createSession, isSessionValid } from "../src/auth/session";
import { call, ORIGIN } from "./helpers";

const WEEK = 604_800_000;
const rows = async () =>
  (await env.DB.prepare("SELECT token_hash, expires_at, created_at FROM sessions ORDER BY created_at").all()).results;
const cookie = (token: string) => ({ Cookie: `__Host-session=${token}` });
const me = async (headers: Record<string, string> = {}) => (await call("/api/v1/auth/me", { headers })).json();
const logout = (headers: Record<string, string> = {}, origin = ORIGIN) =>
  call("/api/v1/auth/logout", { method: "POST", headers: { Origin: origin, ...headers } });

beforeEach(async () => { await env.DB.prepare("DELETE FROM sessions").run(); });

describe("session", () => {
  it("sha256Hex đúng vector chuẩn", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("D1 chỉ lưu SHA-256, hết hạn đúng 7 ngày", async () => {
    const token = await createSession(env.DB, 1000);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await rows()).toEqual([{ token_hash: await sha256Hex(token), expires_at: 1000 + WEEK, created_at: 1000 }]);
    expect(await createSession(env.DB, 1000)).not.toBe(token);
  });
  it("hết hiệu lực đúng tại mốc hết hạn", async () => {
    const token = await createSession(env.DB, 1000);
    expect(await isSessionValid(env.DB, token, 1000 + WEEK - 1)).toBe(true);
    expect(await isSessionValid(env.DB, token, 1000 + WEEK)).toBe(false);
  });
  it("tạo session mới dọn session đã hết hạn, giữ session còn hạn", async () => {
    await createSession(env.DB, 0);
    await createSession(env.DB, 10);
    await createSession(env.DB, WEEK);
    expect((await rows()).map((r) => r.created_at)).toEqual([10, WEEK]);
  });
});

describe("GET /auth/me", () => {
  it("true với session còn hạn", async () => {
    const token = await createSession(env.DB, Date.now());
    expect(await me(cookie(token))).toEqual({ authenticated: true });
  });
  it("false khi không có cookie, cookie rác, hết hạn, hoặc dùng hash làm cookie", async () => {
    const token = await createSession(env.DB, Date.now());
    const hash = await sha256Hex(token);
    expect(await me()).toEqual({ authenticated: false });
    for (const bad of ["", "abc", "%%%", hash]) expect(await me(cookie(bad))).toEqual({ authenticated: false });
    await env.DB.prepare("UPDATE sessions SET expires_at = ?").bind(Date.now() - 1).run();
    expect(await me(cookie(token))).toEqual({ authenticated: false });
  });
});

describe("POST /auth/logout", () => {
  it("xóa đúng dòng hiện tại và xóa cookie", async () => {
    const token = await createSession(env.DB, Date.now());
    const other = await createSession(env.DB, Date.now());
    const res = await logout(cookie(token));
    expect(res.status).toBe(204);
    expect(res.headers.get("set-cookie")).toMatch(/__Host-session=;.*Max-Age=0/);
    expect(await me(cookie(token))).toEqual({ authenticated: false });
    expect(await me(cookie(other))).toEqual({ authenticated: true });
    expect(await rows()).toHaveLength(1);
  });
  it("không có cookie vẫn 204", async () => {
    expect((await logout()).status).toBe(204);
  });
  it("sai Origin thì session còn nguyên", async () => {
    const token = await createSession(env.DB, Date.now());
    expect((await logout(cookie(token), "https://evil.example")).status).toBe(403);
    expect(await rows()).toHaveLength(1);
  });
});

describe("/api/v1/admin", () => {
  const unauthorized = { error: { code: "unauthorized", message: "Authentication required" } };
  it.each([["GET", "/api/v1/admin"], ["GET", "/api/v1/admin/knowledge"], ["POST", "/api/v1/admin/knowledge"]])(
    "%s %s trả 401 khi chưa đăng nhập hoặc hết hạn", async (method, path) => {
      const expired = await createSession(env.DB, Date.now() - WEEK - 1);
      for (const extra of [{}, cookie(expired)]) {
        const res = await call(path, { method, headers: { Origin: ORIGIN, ...extra } });
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual(unauthorized);
        expect(res.headers.get("cache-control")).toBe("no-store");
      }
    });
  it("owner đi qua được (chưa có route nên 404)", async () => {
    const token = await createSession(env.DB, Date.now());
    expect((await call("/api/v1/admin/knowledge", { headers: cookie(token) })).status).toBe(404);
  });
});
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `npx vitest run apps/worker/test/session.test.ts`
Expected: FAIL, không tìm thấy module `../src/auth/crypto`.

- [ ] **Step 3: Cài đặt `crypto.ts`, `session.ts`, `routes.ts`**

- `base64Url`: `encodeBase64Url` từ `hono/utils/encode` **giữ lại `=`**, phải cắt bỏ.
- `createSession`: `drizzle(db).batch([...])` gồm delete `lte(sessions.expiresAt, now)` và insert `{ tokenHash, expiresAt: now + 604_800_000, createdAt: now }`.
- Cookie: dùng `hono/cookie`, tên literal `__Host-session`, `{ httpOnly: true, secure: true, sameSite: "Lax", path: "/", maxAge: 604800 }`. `deleteCookie` cũng phải truyền `secure: true, path: "/"`, thiếu thì Hono ném lỗi.
- `requireOwner`: 401 `unauthorized` / `Authentication required` khi `isAuthenticated` là false.
- Route: `GET /me` trả `{ authenticated }`; `POST /logout` xóa dòng nếu có cookie, luôn xóa cookie, trả 204 body rỗng.

Trong `index.ts`, sau `checkOrigin`: `requireOwner` cho `/api/v1/admin/*` (pattern này khớp cả `/api/v1/admin`), rồi `app.route("/api/v1/auth", authRoutes)`; cả hai trước catch-all.

- [ ] **Step 4: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 5: Commit**

```bash
git add apps/worker
git commit -m "feat(worker): add D1 sessions, logout and admin guard"
```

---

### Task 3: GitHub OAuth, README

**Files:**
- Create: `apps/worker/src/auth/github.ts`
- Modify: `apps/worker/src/auth/routes.ts`, `apps/worker/package.json`, `package-lock.json`, `README.md`
- Test: `apps/worker/test/oauth.test.ts`

**Interfaces:**
- Consumes: `randomToken`, `base64Url`, `createSession`, `setSessionCookie`, `appOrigin`, `apiError`, `call`, `ORIGIN`.
- Produces `github.ts`:
  - `pkceChallenge(verifier: string): Promise<string>` (base64url của SHA-256)
  - `authorizeUrl(input: { clientId: string; redirectUri: string; state: string; challenge: string }): string`
  - `fetchGitHubUserId(input: { clientId: string; clientSecret: string; code: string; verifier: string; redirectUri: string }): Promise<number | null>`: `null` khi GitHub từ chối code; ném lỗi khi phản hồi khác dự kiến

- [ ] **Step 1: Viết test thất bại** (`oauth.test.ts`)

```ts
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pkceChallenge } from "../src/auth/github";
import { call, ORIGIN } from "./helpers";

const REDIRECT_URI = `${ORIGIN}/api/v1/auth/github/callback`;
const json = (body: unknown, status = 200) => Response.json(body, { status });
const github = (token = json({ access_token: "gho_test" }), user = json({ id: 42 })) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
    String(input).includes("access_token") ? token.clone() : user.clone());
const count = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM sessions").first())?.n;
const findCookie = (res: Response, name: string) => res.headers.getSetCookie().find((v) => v.startsWith(`${name}=`));
const start = async () => {
  const res = await call("/api/v1/auth/github");
  const url = new URL(res.headers.get("location")!);
  const setCookie = findCookie(res, "__Host-oauth")!;
  const cookie = setCookie.split(";")[0]!;
  const [state, verifier] = cookie.slice("__Host-oauth=".length).split(".");
  return { res, url, setCookie, cookie, state: state!, verifier: verifier! };
};
const callback = (query: string, cookie?: string) =>
  call(`/api/v1/auth/github/callback?${query}`, { headers: cookie ? { Cookie: cookie } : {} });
const expectCleared = (res: Response) => expect(findCookie(res, "__Host-oauth")).toMatch(/Max-Age=0/);

beforeEach(async () => { await env.DB.prepare("DELETE FROM sessions").run(); });
afterEach(() => { vi.restoreAllMocks(); });

describe("GET /auth/github", () => {
  it("pkceChallenge đúng vector của RFC 7636", async () => {
    expect(await pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"))
      .toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });
  it("chuyển sang GitHub với state, PKCE, không scope", async () => {
    const { res, url, state, verifier } = await start();
    expect(res.status).toBe(302);
    expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "test-client-id", redirect_uri: REDIRECT_URI, state,
      code_challenge: await pkceChallenge(verifier), code_challenge_method: "S256",
    });
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(verifier).not.toBe(state);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
  it("cookie tạm sống 10 phút và mỗi lần một giá trị", async () => {
    const first = await start();
    for (const attr of ["Max-Age=600", "Path=/", "HttpOnly", "Secure", "SameSite=Lax"]) {
      expect(first.setCookie).toContain(attr);
    }
    expect((await start()).state).not.toBe(first.state);
  });
});

describe("GET /auth/github/callback", () => {
  it("owner được tạo session và về /admin", async () => {
    const { cookie, state, verifier } = await start();
    const fetchSpy = github();
    const res = await callback(`code=abc&state=${state}`, cookie);

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/admin");
    expectCleared(res);
    const session = findCookie(res, "__Host-session")!;
    for (const attr of ["Max-Age=604800", "Path=/", "HttpOnly", "Secure", "SameSite=Lax"]) {
      expect(session).toContain(attr);
    }
    expect(session).not.toContain("gho_test");
    expect(await count()).toBe(1);
    const me = await call("/api/v1/auth/me", { headers: { Cookie: session.split(";")[0]! } });
    expect(await me.json()).toEqual({ authenticated: true });

    const [tokenCall, userCall] = fetchSpy.mock.calls;
    expect(tokenCall![0]).toBe("https://github.com/login/oauth/access_token");
    expect(tokenCall![1]?.method).toBe("POST");
    expect(new Headers(tokenCall![1]?.headers).get("accept")).toBe("application/json");
    expect(Object.fromEntries(new URLSearchParams(String(tokenCall![1]?.body)))).toEqual({
      client_id: "test-client-id", client_secret: "test-client-secret", code: "abc",
      code_verifier: verifier, redirect_uri: REDIRECT_URI,
    });
    expect(userCall![0]).toBe("https://api.github.com/user");
    const headers = new Headers(userCall![1]?.headers);
    expect(headers.get("authorization")).toBe("Bearer gho_test");
    expect(headers.get("user-agent")).toBe("DevSpace");
  });

  it("tài khoản khác bị 403, không tạo session", async () => {
    const { cookie, state } = await start();
    github(undefined, json({ id: 43 }));
    const res = await callback(`code=abc&state=${state}`, cookie);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: { code: "forbidden", message: "This GitHub account is not allowed" } });
    expect(findCookie(res, "__Host-session")).toBeUndefined();
    expect(await count()).toBe(0);
  });

  const failed = { error: { code: "oauth_failed", message: "GitHub sign-in failed. Please start again." } };

  it.each<[string, (s: string) => string, ((c: string) => string | undefined)?]>([
    ["không có cookie", (s) => `code=abc&state=${s}`, () => undefined],
    ["state không khớp", () => "code=abc&state=other"],
    ["người dùng bấm Cancel", (s) => `error=access_denied&state=${s}`],
    ["thiếu state", () => "code=abc"],
    ["thiếu verifier trong cookie", (s) => `code=abc&state=${s}`, (c) => c.split(".")[0]],
    ["state rỗng", () => "code=abc&state=", () => "__Host-oauth=.verifier"],
  ])("400 và không gọi GitHub: %s", async (_name, query, alter) => {
    const { cookie, state } = await start();
    const fetchSpy = github();
    const res = await callback(query(state), alter ? alter(cookie) : cookie);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(failed);
    expectCleared(res);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await count()).toBe(0);
  });

  it("GitHub từ chối code (200 kèm error) trả 400", async () => {
    const { cookie, state } = await start();
    github(json({ error: "bad_verification_code" }));
    const res = await callback(`code=old&state=${state}`, cookie);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(failed);
    expect(await count()).toBe(0);
  });

  it.each<[string, Response | undefined, Response | undefined]>([
    ["token endpoint 502", json({}, 502), undefined],
    ["token body lạ", json({}), undefined],
    ["user API 403", undefined, json({ message: "no" }, 403)],
    ["id là chuỗi", undefined, json({ id: "42" })],
  ])("500, không tạo session: %s", async (_name, token, user) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { cookie, state } = await start();
    github(token, user);
    const res = await callback(`code=abc&state=${state}`, cookie);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: "internal", message: "Internal error" } });
    expect(await count()).toBe(0);
  });
});
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `npx vitest run apps/worker/test/oauth.test.ts`
Expected: FAIL, không tìm thấy module `../src/auth/github`.

- [ ] **Step 3: Cài đặt `github.ts` và hai route**

Run trước: `npm install zod@^4 -w @devspace/worker`
Expected: thành công, không có `EBADENGINE`; `wrangler` vẫn `4.86.0`.

`github.ts`:
- Gọi `fetch` toàn cục với URL dạng chuỗi và `init` (test dựa vào đó); body token là `URLSearchParams`.
- Token: non-2xx thì ném; body có `error` thì trả `null`; còn lại Zod `{ access_token: string không rỗng }`.
- User: header `Authorization`, `Accept: application/vnd.github+json`, `User-Agent: DevSpace`; non-2xx thì ném; Zod `{ id: số nguyên dương }`, không ép kiểu.
- Thông báo lỗi ném ra chỉ gồm status, không chứa token, code hay secret.

`GET /github`: `state` và `verifier` là hai lần `randomToken()`; cookie `__Host-oauth` giá trị `` `${state}.${verifier}` ``, cùng thuộc tính cookie session nhưng `maxAge: 600` (phải là `Lax`, `Strict` làm mất cookie khi GitHub chuyển về); redirect 302. `redirectUri` ở cả hai route là `appOrigin(c.env) + "/api/v1/auth/github/callback"`, không lấy từ request.

`GET /github/callback`, đúng thứ tự:
1. Đọc cookie `__Host-oauth` rồi xóa nó (mọi nhánh).
2. Zod query `{ code, state }` đều không rỗng; cookie phải có đủ hai phần không rỗng; `state` khớp. Sai: 400 `oauth_failed`.
3. `fetchGitHubUserId` trả `null`: 400 `oauth_failed`.
4. `String(id) !== c.env.OWNER_GITHUB_ID.trim()`: 403 `forbidden`.
5. `createSession(c.env.DB, Date.now())`, `setSessionCookie`, redirect `/admin`.

- [ ] **Step 4: Kiểm tra**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, không lỗi.

- [ ] **Step 5: Cập nhật README**

Đổi dòng trạng thái thành giai đoạn 2/8. Thêm mục "Đăng nhập ở local":
1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App. Homepage `http://localhost:8787`, callback `http://localhost:8787/api/v1/auth/github/callback`.
2. Copy `apps/worker/.dev.vars.example` thành `apps/worker/.dev.vars`, điền Client ID, Client secret, và `OWNER_GITHUB_ID` là field `id` ở `https://api.github.com/users/<username>`.
3. Mở `http://localhost:8787/api/v1/auth/github`.
4. Nếu dùng Vite dev server thì `APP_ORIGIN` và hai URL của OAuth App đổi sang cổng 5173.
5. Production dùng OAuth App riêng (giai đoạn 8).

- [ ] **Step 6: Commit**

```bash
git add apps/worker package-lock.json README.md
git commit -m "feat(worker): sign in owner with GitHub OAuth"
```

- [ ] **Step 7: Kiểm tra trên bản sạch** (CI không có `.dev.vars`)

Run: `git clone . <thư mục trống ngoài dự án>`, rồi trong đó `npm ci; npm run lint; npm run typecheck; npm test`
Expected: tất cả thành công. Cảnh báo thiếu secret của wrangler là bình thường.

- [ ] **Step 8: Kiểm tra với GitHub thật** (cần chủ dự án)

Test giả lập GitHub và gọi app trực tiếp, nên bước này mới kiểm chứng OAuth, cookie trên trình duyệt và `Origin` qua `wrangler dev`. Nhờ chủ dự án làm mục 1–2 trong README; không tự nhập hay đọc secret. Chạy `npm run build; npm run db:migrate:local -w @devspace/worker`, rồi `npm run dev:worker` ở chế độ nền, kiểm tra bằng Chrome hoặc Edge:

| Thao tác | Mong đợi |
|---|---|
| Mở `/api/v1/auth/github`, đồng ý trên GitHub | Về `/admin` |
| Mở `/api/v1/auth/me` | `{"authenticated":true}` |
| Trong console của trang: `(await fetch("/api/v1/auth/logout", { method: "POST" })).status` | `204` |
| Mở lại `/api/v1/auth/me` | `{"authenticated":false}` |
| `curl.exe -i -X POST http://localhost:8787/api/v1/auth/logout` | `403`, `forbidden_origin` |

Nếu `/me` vẫn false sau đăng nhập (trình duyệt không nhận cookie `__Host-` trên `http://localhost`), thêm `--local-protocol https` vào lệnh `wrangler dev`, đổi `APP_ORIGIN` và callback sang `https://localhost:8787`, thử lại và ghi vào README. Dừng tiến trình sau khi kiểm tra. Chưa làm được bước này thì báo là chưa kiểm chứng.

---

## Để lại cho plan sau

| Nội dung | Giai đoạn |
|---|---|
| §8 CSP; link Admin và trạng thái đăng nhập trên giao diện; trang lỗi đăng nhập (hiện trả JSON) | 3–4 |
| Route admin §9 (đã được `requireOwner` và `noStore` che sẵn nếu nằm dưới `/api/v1/admin/`); `Cache-Control: public, max-age=60` cho API public | 4 |
| `X-Robots-Tag: noindex` cho response API (§11) | 6 |
| OAuth App production, đặt bốn secret trên Cloudflare, đo CPU | 8 |
