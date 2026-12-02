import { describe, expect, it } from "vitest";
import { call } from "./helpers";

const POLICY = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'";
const serve = (path: string, type: string, status = 200) => {
  const ASSETS = {
    // fetch() responses have immutable headers, like the real assets binding.
    fetch: async () => new Response("body", { status, headers: { "content-type": type, etag: "abc" } }),
  } as unknown as Fetcher;
  return call(path, {}, { ASSETS });
};

describe("CSP", () => {
  it.each([["/", 200], ["/knowledge", 200], ["/missing", 404]])("gắn cho HTML ở %s, giữ nguyên phần còn lại", async (path, status) => {
    const res = await serve(path, "text/html; charset=utf-8", status);
    expect(res.headers.get("content-security-policy")).toBe(POLICY);
    expect(res.status).toBe(status);
    // Pages that get their own meta lose the shell's validator (see seoPages.test.ts).
    expect(res.headers.get("etag")).toBe(path === "/missing" ? "abc" : null);
    expect(await res.text()).toBe("body");
  });
  it.each(["text/javascript", "image/svg+xml", "application/json"])("không gắn cho %s", async (type) => {
    expect((await serve("/theme.js", type)).headers.get("content-security-policy")).toBeNull();
  });
  it("304 không có content-type thì đi qua nguyên vẹn", async () => {
    const ASSETS = { fetch: async () => new Response(null, { status: 304 }) } as unknown as Fetcher;
    expect((await call("/", {}, { ASSETS })).status).toBe(304);
  });
  it("API không bị gắn", async () => {
    expect((await call("/api/v1/nope")).headers.get("content-security-policy")).toBeNull();
  });
});
