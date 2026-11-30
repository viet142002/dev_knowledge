import { env } from "cloudflare:workers";
import type { Page, KnowledgeSummary } from "@devspace/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { call, reset } from "./helpers";

const run = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args).run();
const item = (id: string, patch: Record<string, unknown> = {}) => {
  const row = { id, title: id, slug: id, summary: "", type: "note", content_markdown: "secret-body", language: null,
    category_id: null, status: "published", is_favorite: 0, created_at: 1, updated_at: 1, published_at: 1, ...patch };
  const keys = Object.keys(row);
  return run(`INSERT INTO knowledge_items (${keys}) VALUES (${keys.map(() => "?")})`, ...Object.values(row));
};
const list = async (query = "") => (await (await call(`/api/v1/knowledge${query}`)).json()) as Page<KnowledgeSummary>;
const slugs = async (query = "") => (await list(query)).items.map((i) => i.slug);

beforeEach(async () => {
  await reset();
  await run("INSERT INTO categories (id,name,slug,parent_id) VALUES ('c1','Web','web',NULL)");
  await run("INSERT INTO categories (id,name,slug,parent_id) VALUES ('c2','React','react','c1')");
  await run("INSERT INTO tags (id,name,slug) VALUES ('t1','Hooks','hooks'),('t2','Async','async')");
  await item("zeta", { title: "Zeta", published_at: 30, updated_at: 30, category_id: "c1" });
  await item("dong", { title: "Đồng bộ", published_at: 20, updated_at: 40, category_id: "c2", language: "typescript", is_favorite: 1, type: "hook" });
  await item("an", { title: "An toàn", published_at: 10, updated_at: 10 });
  await item("hidden", { status: "draft", published_at: null, category_id: "c1", is_favorite: 1 });
  await run("INSERT INTO knowledge_tags (knowledge_id,tag_id) VALUES ('zeta','t1'),('dong','t1'),('dong','t2'),('hidden','t1')");
  await run("INSERT INTO knowledge_drafts (knowledge_id,payload,updated_at) VALUES ('an',?,99)",
    JSON.stringify({ title: "DRAFT TITLE", slug: "draft-slug", categoryId: "c2", tagIds: ["t2"], contentMarkdown: "draft-body" }));
});

describe("danh sách public", () => {
  it("chỉ bài published, không kèm nội dung, mới publish trước", async () => {
    const page = await list();
    expect(page).toMatchObject({ page: 1, pageSize: 20, total: 3 });
    expect(page.items.map((i) => i.slug)).toEqual(["zeta", "dong", "an"]);
    expect(JSON.stringify(page)).not.toMatch(/secret-body|DRAFT|draft-/);
    expect(page.items[1]!.tags.map((t) => t.slug).sort()).toEqual(["async", "hooks"]);
  });
  it.each([
    ["?sort=updated", ["dong", "zeta", "an"]],
    ["?sort=title", ["an", "dong", "zeta"]],
    ["?type=hook", ["dong"]],
    ["?language=typescript", ["dong"]],
    ["?favorite=true", ["dong"]],
    ["?category=web", ["zeta", "dong"]],
    ["?category=react", ["dong"]],
    ["?category=nope", []],
    ["?tag=hooks", ["zeta", "dong"]],
    ["?tag=hooks&tag=async", ["dong"]],
    ["?tag=hooks&tag=hooks", ["zeta", "dong"]],
    ["?tag=async&category=web&favorite=true", ["dong"]],
    ["?pageSize=2&page=2", ["an"]],
    ["?q=anything", ["zeta", "dong", "an"]],
  ])("%s", async (query, expected) => {
    expect(await slugs(query)).toEqual(expected);
  });
  it("total tính sau filter, query sai trả 400", async () => {
    expect((await list("?tag=hooks&pageSize=1")).total).toBe(2);
    expect((await call("/api/v1/knowledge?pageSize=1000")).status).toBe(400);
  });
});

describe("chi tiết và taxonomy", () => {
  it("trả nội dung đã publish, không phải bản nháp", async () => {
    const body = await (await call("/api/v1/knowledge/an")).json();
    expect(body).toMatchObject({ title: "An toàn", contentMarkdown: "secret-body", categoryId: null, tags: [] });
  });
  it.each(["hidden", "draft-slug", "nope"])("%s trả 404 giống nhau", async (slug) => {
    const res = await call(`/api/v1/knowledge/${slug}`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "not_found", message: "Not found" } });
    expect(res.headers.get("cache-control")).toBeNull();
  });
  it("cache 60 giây cho response thành công, không cần đăng nhập", async () => {
    for (const path of ["/knowledge", "/knowledge/an", "/categories", "/tags"]) {
      const res = await call(`/api/v1${path}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    }
    expect(((await (await call("/api/v1/tags")).json()) as { name: string }[]).map((t) => t.name)).toEqual(["Async", "Hooks"]);
  });
});
