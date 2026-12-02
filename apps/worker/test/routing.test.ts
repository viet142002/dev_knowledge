import { env } from "cloudflare:workers";
import { beforeEach, expect, it, vi } from "vitest";
import app from "../src/index";

const assets = { fetch: vi.fn(async () => new Response("shell")) };
const ORIGIN = "https://devspace.test";
const call = (path: string, method = "GET") =>
  app.request(path, { method, headers: { Origin: ORIGIN } }, { ...env, APP_ORIGIN: ORIGIN, ASSETS: assets });
beforeEach(() => { assets.fetch.mockClear(); });

it.each([["/api", "GET"], ["/api/v1/nope", "GET"], ["/api/v1/nope", "POST"]])(
  "%s %s trả 404 JSON", async (path, method) => {
    const res = await call(path, method);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "not_found", message: "Not found" } });
    expect(assets.fetch).not.toHaveBeenCalled();
  });

it.each(["/", "/knowledge/abc", "/apiary"])("%s lấy từ assets", async (path) => {
  expect(await (await call(path)).text()).toBe("shell");
});

it.each([
  "/api/v1/knowledge", "/api/v1/categories", "/api/v1/knowledge/khong-co", "/api/v1/nope", "/api/v1/admin/knowledge",
  "/api/v1/auth/me", "/api",
])("%s gửi X-Robots-Tag: noindex", async (path) => {
  expect((await call(path)).headers.get("x-robots-tag")).toBe("noindex");
});

it("lỗi 500 của API cũng gửi X-Robots-Tag", async () => {
  const broken = { prepare: () => { throw new Error("D1 down"); } } as unknown as D1Database;
  vi.spyOn(console, "error").mockImplementation(() => {});
  const res = await app.request("/api/v1/categories", {}, { ...env, APP_ORIGIN: ORIGIN, ASSETS: assets, DB: broken });
  expect([res.status, res.headers.get("x-robots-tag")]).toEqual([500, "noindex"]);
});

it("trang HTML thường không có X-Robots-Tag", async () => {
  expect((await call("/knowledge")).headers.get("x-robots-tag")).toBeNull();
});
