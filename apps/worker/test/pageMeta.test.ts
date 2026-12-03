import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DESCRIPTION, resolvePageMeta } from "../src/seo/pageMeta";
import { reset } from "./helpers";

const ORIGIN = "https://devspace.test";
const run = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args).run();
const item = (id: string, patch: Record<string, unknown> = {}) => {
  const row = { id, title: id, slug: id, summary: "", type: "note", content_markdown: "", language: null,
    category_id: null, status: "published", is_favorite: 0, created_at: 1, updated_at: 1, published_at: 1, ...patch };
  const keys = Object.keys(row);
  return run(`INSERT INTO knowledge_items (${keys}) VALUES (${keys.map(() => "?")})`, ...Object.values(row));
};
const meta = (path: string) => resolvePageMeta(env.DB, ORIGIN, new URL(path, ORIGIN));

beforeEach(async () => {
  await reset();
  await item("a", { slug: "debounce", title: "Debounce", summary: "Delay a value", seo_title: "SEO Debounce", seo_description: "SEO about debounce" });
  await item("b", { slug: "plain", title: "Plain title", summary: "Plain summary" });
  await item("c", { slug: "bare", title: "Bare" });
  await item("d", { slug: "draft-slug", title: "DRAFT TITLE", status: "draft", published_at: null });
  await item("e", { slug: "live", title: "Live title" });
  await run("INSERT INTO knowledge_drafts (knowledge_id,payload,updated_at) VALUES ('e',?,9)",
    JSON.stringify({ title: "DRAFT TITLE", slug: "draft-slug-2", summary: "DRAFT TITLE" }));
});

describe("resolvePageMeta", () => {
  it.each([
    ["/", "DevSpace", `${ORIGIN}/`],
    ["/knowledge", "Knowledge · DevSpace", `${ORIGIN}/knowledge`],
    ["/tools", "Developer Tools · DevSpace", `${ORIGIN}/tools`],
  ])("%s có title và canonical", async (path, title, canonical) => {
    expect(await meta(path)).toEqual({
      title, ogTitle: title, description: DEFAULT_DESCRIPTION, canonical, ogType: "website", noindex: false, status: 200,
    });
  });
  it("/about có mô tả riêng", async () => {
    expect(await meta("/about")).toMatchObject({
      title: "About · DevSpace", canonical: `${ORIGIN}/about`, description: expect.stringContaining("hooks, snippets"),
    });
  });
  it("bài published: seo_title và seo_description được ưu tiên, rồi title và summary", async () => {
    expect(await meta("/knowledge/debounce")).toEqual({
      title: "SEO Debounce · DevSpace", ogTitle: "SEO Debounce", description: "SEO about debounce",
      canonical: `${ORIGIN}/knowledge/debounce`, ogType: "article", noindex: false, status: 200,
    });
    expect(await meta("/knowledge/plain")).toMatchObject({
      title: "Plain title · DevSpace", ogTitle: "Plain title", description: "Plain summary",
    });
  });
  it("bài không có summary: mô tả mặc định", async () => {
    expect(await meta("/knowledge/bare")).toMatchObject({ description: DEFAULT_DESCRIPTION });
  });
  it.each(["draft-slug", "draft-slug-2", "khong-co", "%E0%A4%A", "%00", "a".repeat(5000)])(
    "slug %j: 404 và noindex, không lộ bản nháp", async (slug) => {
      const result = await meta(`/knowledge/${slug}`);
      expect(result).toMatchObject({ status: 404, noindex: true, title: "Article not found · DevSpace", description: DEFAULT_DESCRIPTION });
      expect(JSON.stringify(result)).not.toContain("DRAFT TITLE");
    });
  it("bài published có bản nháp: meta lấy từ bản đã publish", async () => {
    const result = await meta("/knowledge/live");
    expect(result).toMatchObject({ ogTitle: "Live title", status: 200 });
    expect(JSON.stringify(result)).not.toContain("DRAFT TITLE");
  });
  it("/knowledge có q thì noindex và canonical bỏ query; type=hook thì không noindex", async () => {
    expect(await meta("/knowledge?q=debounce")).toMatchObject({ noindex: true, canonical: `${ORIGIN}/knowledge` });
    expect(await meta("/knowledge?type=hook")).toMatchObject({ noindex: false, canonical: `${ORIGIN}/knowledge` });
  });
  it.each([
    ["/knowledge/debounce/", `${ORIGIN}/knowledge/debounce`],
    ["/Knowledge", `${ORIGIN}/knowledge`],
    ["/KNOWLEDGE/", `${ORIGIN}/knowledge`],
  ])("%s: dấu / cuối và chữ hoa ở phần tĩnh không ảnh hưởng", async (path, canonical) => {
    expect(await meta(path)).toMatchObject({ canonical, status: 200 });
  });
  it("slug viết dưới dạng %-encoded vẫn có canonical sạch, một URL cho một bài", async () => {
    const result = await meta("/knowledge/%64ebounce");
    expect(result).toMatchObject({ status: 200, canonical: `${ORIGIN}/knowledge/debounce` });
  });
  it("slug phân biệt chữ hoa", async () => {
    expect(await meta("/knowledge/Debounce")).toMatchObject({ status: 404 });
  });
  it.each(["/admin", "/admin/knowledge/x", "/settings"])("%s noindex", async (path) => {
    expect(await meta(path)).toMatchObject({ noindex: true, title: "DevSpace", status: 200, canonical: `${ORIGIN}${path}` });
  });
  it.each(["/favorites", "/nope", "/api/v1/knowledge", "/assets/x.js", "/knowledge/a/b"])(
    "%s trả null và không query D1", async (path) => {
      const db = { prepare: vi.fn() } as unknown as D1Database;
      expect(await resolvePageMeta(db, ORIGIN, new URL(path, ORIGIN))).toBeNull();
      expect(db.prepare).not.toHaveBeenCalled();
    });
});
