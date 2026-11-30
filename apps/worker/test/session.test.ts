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
