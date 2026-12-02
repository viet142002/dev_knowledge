import { env } from "cloudflare:workers";
import type { AdminKnowledge, KnowledgeFields } from "@devspace/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { admin, call, ORIGIN, reset } from "./helpers";

const run = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args).run();
const item = (id: string, patch: Record<string, unknown> = {}) => {
  const row = { id, title: id, slug: id, summary: "", type: "note", content_markdown: "", language: null,
    category_id: null, status: "published", is_favorite: 0, created_at: 1, updated_at: 1, published_at: 1, ...patch };
  const keys = Object.keys(row);
  return run(`INSERT INTO knowledge_items (${keys}) VALUES (${keys.map(() => "?")})`, ...Object.values(row));
};
const sitemap = async (init: RequestInit = {}) => {
  const ASSETS = { fetch: vi.fn() } as unknown as Fetcher;
  const res = await call("/sitemap.xml", init, { ASSETS });
  return { res, xml: await res.text(), assets: ASSETS.fetch as ReturnType<typeof vi.fn> };
};
const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);

beforeEach(async () => {
  await reset();
});

describe("sitemap.xml", () => {
  it("có trang chủ, /knowledge và mỗi bài published, bài mới publish trước, lastmod ISO", async () => {
    await item("old", { slug: "old", published_at: 10, updated_at: Date.UTC(2026, 0, 2) });
    await item("new", { slug: "new", published_at: 20, updated_at: Date.UTC(2026, 5, 7, 8, 9, 10) });
    const { xml, res } = await sitemap();
    expect(res.status).toBe(200);
    expect(locs(xml)).toEqual([
      `${ORIGIN}/`, `${ORIGIN}/about`, `${ORIGIN}/knowledge`, `${ORIGIN}/knowledge/new`, `${ORIGIN}/knowledge/old`,
    ]);
    expect(xml).toContain("<lastmod>2026-06-07T08:09:10.000Z</lastmod>");
    expect(xml).toContain("<lastmod>2026-01-02T00:00:00.000Z</lastmod>");
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  });
  it("không có bản nháp, bài đã unpublish, hay chữ của bản nháp", async () => {
    await item("live", { slug: "live", title: "Live" });
    await item("d", { slug: "draft-slug", title: "DRAFT TITLE", status: "draft", published_at: null });
    await run("INSERT INTO knowledge_drafts (knowledge_id,payload,updated_at) VALUES ('live',?,9)",
      JSON.stringify({ title: "DRAFT TITLE", slug: "secret-new-slug" }));
    const { xml } = await sitemap();
    expect(locs(xml)).toEqual([`${ORIGIN}/`, `${ORIGIN}/about`, `${ORIGIN}/knowledge`, `${ORIGIN}/knowledge/live`]);
    expect(xml).not.toMatch(/DRAFT|draft-slug|secret-new-slug/);
  });
  it("lưu bản nháp của bài published không đổi lastmod", async () => {
    const fields: KnowledgeFields = {
      title: "T", slug: "t", summary: "", type: "note", contentMarkdown: "x", language: null,
      categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null,
    };
    const created = (await (await admin("POST", "/knowledge", fields)).json()) as AdminKnowledge;
    const published = (await (await admin("POST", `/knowledge/${created.id}/publish`, { updatedAt: created.updatedAt })).json()) as AdminKnowledge;
    const before = (await sitemap()).xml;
    await new Promise((resolve) => setTimeout(resolve, 5));
    const saved = await admin("PATCH", `/knowledge/${created.id}`, {
      updatedAt: published.updatedAt, fields: { ...fields, title: "Draft edit", slug: "t2" },
    });
    expect(saved.status).toBe(200);
    expect((await sitemap()).xml).toBe(before);
  });
  it("origin lấy từ APP_ORIGIN, không từ Host", async () => {
    await item("a");
    const { xml } = await sitemap({ headers: { Host: "evil.test", "X-Forwarded-Host": "evil.test" } });
    expect(locs(xml).every((loc) => loc!.startsWith(ORIGIN))).toBe(true);
    expect(xml).not.toContain("evil.test");
  });
  it("slug lạ được mã hóa URL, XML vẫn an toàn", async () => {
    await item("x", { slug: "a&b<c>" });
    const { xml } = await sitemap();
    expect(xml).toContain("<loc>https://devspace.test/knowledge/a%26b%3Cc%3E</loc>");
  });
  it("thư viện rỗng: vẫn là XML hợp lệ với hai URL tĩnh", async () => {
    expect(locs((await sitemap()).xml)).toEqual([`${ORIGIN}/`, `${ORIGIN}/about`, `${ORIGIN}/knowledge`]);
  });
  it("header, và không đi qua ASSETS", async () => {
    const { res, assets } = await sitemap();
    expect(res.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    expect(assets).not.toHaveBeenCalled();
  });
});

describe("robots.txt", () => {
  it("cho phép crawl, không chặn /api, có Sitemap", async () => {
    const ASSETS = { fetch: vi.fn() } as unknown as Fetcher;
    const res = await call("/robots.txt", {}, { ASSETS });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    const body = await res.text();
    expect(body).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
    expect(body).not.toContain("Disallow");
    expect((ASSETS.fetch as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
  });
});
