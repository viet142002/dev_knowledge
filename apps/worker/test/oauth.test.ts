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
