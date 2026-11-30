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
