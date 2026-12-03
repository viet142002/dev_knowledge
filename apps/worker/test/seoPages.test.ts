import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { call, reset } from "./helpers";

const SHELL = `<!doctype html><html lang="en"><head><meta name="description" content="shell"><meta charset="utf-8"><title>DevSpace</title></head><body><div id="root"></div></body></html>`;
const POLICY = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'";
const run = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args).run();
const item = (id: string, patch: Record<string, unknown> = {}) => {
  const row = { id, title: id, slug: id, summary: "", type: "note", content_markdown: "", language: null,
    category_id: null, status: "published", is_favorite: 0, created_at: 1, updated_at: 1, published_at: 1, ...patch };
  const keys = Object.keys(row);
  return run(`INSERT INTO knowledge_items (${keys}) VALUES (${keys.map(() => "?")})`, ...Object.values(row));
};
// Answers like the assets binding: the shell for every path, 304 when it is asked "unchanged since".
const assets = (reply?: () => Response) => {
  const fetch = vi.fn(async (request: Request) => {
    if (reply) return reply();
    if (request.headers.get("if-none-match") === '"shell"') return new Response(null, { status: 304 });
    return new Response(SHELL, {
      headers: { "content-type": "text/html; charset=utf-8", etag: '"shell"', "last-modified": "Mon, 01 Jan 2026 00:00:00 GMT" },
    });
  });
  return { fetch, binding: { fetch } as unknown as Fetcher };
};
const get = (path: string, init: RequestInit = {}, stub = assets()) => call(path, init, { ASSETS: stub.binding });

beforeEach(async () => {
  await reset();
  await item("a", { slug: "debounce", title: "Debounce", summary: "Delay a value", seo_title: "SEO Debounce", seo_description: "SEO about debounce" });
  await item("d", { slug: "draft-slug", title: "DRAFT TITLE", status: "draft", published_at: null });
  await item("u", { slug: "was-live", title: "Was live", status: "draft", published_at: null });
});

describe("meta của trang public", () => {
  it("bài published: title, description, canonical và Open Graph đúng", async () => {
    const res = await get("/knowledge/debounce");
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain("<title>SEO Debounce · DevSpace</title>");
    expect(html).toContain('<meta name="description" content="SEO about debounce">');
    expect(html).toContain('<link rel="canonical" href="https://devspace.test/knowledge/debounce">');
    expect(html).toContain('<meta property="og:title" content="SEO Debounce">');
    expect(html).toContain('<meta property="og:description" content="SEO about debounce">');
    expect(html).toContain('<meta property="og:type" content="article">');
    expect(html).toContain('<meta property="og:url" content="https://devspace.test/knowledge/debounce">');
    expect(html).not.toContain("noindex");
    expect(html).toContain('<div id="root"></div>');
  });
  it.each([["/", "<title>DevSpace</title>"], ["/knowledge", "<title>Knowledge · DevSpace</title>"]])(
    "%s có meta mặc định", async (path, title) => {
      const html = await (await get(path)).text();
      expect(html).toContain(title);
      expect(html).toContain('content="A personal library of developer knowledge."');
      expect(html.match(/name="description"/g)).toHaveLength(1);
      expect(html).toContain('<meta property="og:type" content="website">');
    });
  it.each(["draft-slug", "was-live", "khong-co", "%E0%A4%A"])("slug %j: 404, noindex, shell còn nguyên", async (slug) => {
    const res = await get(`/knowledge/${slug}`);
    const html = await res.text();
    expect(res.status).toBe(404);
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toContain('<div id="root"></div>');
    expect(html).not.toContain("DRAFT TITLE");
  });
  it.each(["/admin", "/settings", "/knowledge?q=x"])("%s có noindex, status 200", async (path) => {
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<meta name="robots" content="noindex">');
  });
  it("seo_title và seo_description chứa dấu nháy, <, & và </title><script>: bị thoát", async () => {
    await item("x", { slug: "evil", seo_title: 'A"B</title><script>alert(1)</script>&', seo_description: '"><script>alert(2)</script>' });
    const res = await get("/knowledge/evil");
    const html = await res.text();
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;/title&gt;");
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/<script/g)).toBeNull();
    expect(res.headers.get("content-security-policy")).toBe(POLICY);
  });
  it("vẫn có CSP trên HTML đã chèn meta", async () => {
    expect((await get("/knowledge/debounce")).headers.get("content-security-policy")).toBe(POLICY);
  });
  it("If-None-Match của shell không dẫn tới 304 và không còn validator cũ", async () => {
    const stub = assets();
    const res = await get(
      "/knowledge/debounce",
      { headers: { "If-None-Match": '"shell"', "If-Modified-Since": "Tue, 02 Jan 2026 00:00:00 GMT" } },
      stub,
    );
    expect(res.status).toBe(200);
    const sent = stub.fetch.mock.calls[0]![0];
    expect(sent.headers.get("if-none-match")).toBeNull();
    expect(sent.headers.get("if-modified-since")).toBeNull();
    for (const name of ["etag", "last-modified", "content-length"]) expect(res.headers.get(name)).toBeNull();
    expect(res.headers.get("cache-control")).toBe("no-cache");
    expect(await res.text()).toContain("SEO Debounce");
  });
  it("file không phải HTML đi qua nguyên vẹn", async () => {
    const res = await get("/theme.js", {}, assets(() => new Response("x", { headers: { "content-type": "text/javascript" } })));
    expect([await res.text(), res.status, res.headers.get("cache-control")]).toEqual(["x", 200, null]);
  });
  it("trang HTML mà assets không trả 200 đi qua nguyên vẹn", async () => {
    const res = await get("/knowledge/debounce", {}, assets(() => new Response("down", { status: 500, headers: { "content-type": "text/html" } })));
    expect([await res.text(), res.status, res.headers.get("cache-control")]).toEqual(["down", 500, null]);
  });
  it("trang không thuộc danh sách đi qua nguyên vẹn, kể cả 304", async () => {
    for (const path of ["/favorites", "/nope"]) expect(await (await get(path)).text()).toBe(SHELL);
    expect((await get("/favorites", { headers: { "If-None-Match": '"shell"' } })).status).toBe(304);
  });
  it("HEAD trả cùng status và header như GET, không body", async () => {
    const got = await get("/knowledge/draft-slug");
    const headed = await get("/knowledge/draft-slug", { method: "HEAD" });
    expect(headed.status).toBe(got.status);
    expect(headed.headers.get("cache-control")).toBe(got.headers.get("cache-control"));
    expect(await headed.text()).toBe("");
  });
  it("POST tới trang đi đường cũ, không chèn meta", async () => {
    const stub = assets();
    const res = await call("/knowledge/debounce", { method: "POST", headers: { Origin: "https://devspace.test" } }, { ASSETS: stub.binding });
    expect(await res.text()).toBe(SHELL);
    expect(stub.fetch).toHaveBeenCalledTimes(1);
  });
  it("database lỗi: trang vẫn được phục vụ như cũ", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const DB = { prepare: () => { throw new Error("D1 down"); } } as unknown as D1Database;
    const res = await call("/knowledge/debounce", {}, { ASSETS: assets().binding, DB });
    expect([res.status, await res.text()]).toEqual([200, SHELL]);
  });
});

describe("trang /about tĩnh", () => {
  const ABOUT = '<!doctype html><html data-type="software"><head><title>x</title><meta property="og:title" content="x"></head><body></body></html>';
  const about = () => assets(() => new Response(ABOUT, { headers: { "content-type": "text/html", etag: '"a"' } }));
  it.each(["GET", "HEAD"])("%s /about lấy file /about/, gắn meta và CSP, không cache", async (method) => {
    const stub = about();
    const res = await get("/about", { method, headers: { "If-None-Match": '"a"' } }, stub);
    expect(res.status).toBe(200);
    expect(new URL(stub.fetch.mock.calls[0]![0].url).pathname).toBe("/about/");
    expect(stub.fetch.mock.calls[0]![0].headers.get("if-none-match")).toBeNull();
    expect(res.headers.get("content-security-policy")).toBe(POLICY);
    expect(res.headers.get("cache-control")).toBe("no-cache");
    expect(res.headers.get("etag")).toBeNull();
    if (method !== "GET") return;
    const html = await res.text();
    expect(html).toContain("<title>About · DevSpace</title>");
    expect(html.match(/og:title/g)).toHaveLength(1);
  });
  it.each(["/about/", "/about/index.html"])("%s chuyển về /about", async (path) => {
    const res = await get(path, { redirect: "manual" });
    expect([res.status, res.headers.get("location")]).toEqual([301, "/about"]);
  });
  it("file cạnh trang đi qua nguyên vẹn", async () => {
    const res = await get("/about/about.js", {}, assets(() => new Response("x", { headers: { "content-type": "text/javascript" } })));
    expect(await res.text()).toBe("x");
  });
});

// The real assets binding (the built web app), not a stub: catches a change in the asset config
// that would make the shell stop being a 200 for these paths.
describe("với assets thật", () => {
  it("bài published: 200, meta mới và script của app còn nguyên", async () => {
    const res = await call("/knowledge/debounce");
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain("<title>SEO Debounce · DevSpace</title>");
    expect(html).toMatch(/<script type="module"[^>]* src="\/assets\/[^"]+\.js"/);
    expect(res.headers.get("content-type")).toContain("text/html");
  });
  it("/about: trang tĩnh, meta đã gắn", async () => {
    const res = await call("/about");
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('data-type="software"');
    expect(html).toContain("<title>About · DevSpace</title>");
    expect(html).toContain('rel="canonical"');
  });
  it("slug lạ: 404, noindex, script của app còn nguyên", async () => {
    const res = await call("/knowledge/khong-co");
    const html = await res.text();
    expect(res.status).toBe(404);
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toMatch(/<script type="module"[^>]* src="\/assets\/[^"]+\.js"/);
  });
});
