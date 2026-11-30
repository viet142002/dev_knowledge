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
