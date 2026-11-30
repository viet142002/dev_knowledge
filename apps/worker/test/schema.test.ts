import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const run = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args).run();
const all = async (sql: string, ...args: unknown[]) => (await env.DB.prepare(sql).bind(...args).all()).results;
const names = async (type: string) => (await all("SELECT name FROM sqlite_master WHERE type = ?", type)).map((r) => r.name);
const item = (id: string, slug = id, status = "draft", categoryId: string | null = null) =>
  run("INSERT INTO knowledge_items (id, title, slug, type, status, category_id, created_at, updated_at) VALUES (?, 't', ?, 'note', ?, ?, 1, 1)",
    id, slug, status, categoryId);
const category = (id: string, parentId: string | null = null) =>
  run("INSERT INTO categories (id, name, slug, parent_id) VALUES (?, ?, ?, ?)", id, id, id, parentId);

describe("schema", () => {
  it("có đủ bảng và index", async () => {
    expect(await names("table")).toEqual(expect.arrayContaining(
      ["knowledge_items", "knowledge_drafts", "categories", "tags", "knowledge_tags", "sessions", "knowledge_fts"]));
    expect(await names("index")).toEqual(expect.arrayContaining(["knowledge_items_status_published_idx",
      "knowledge_items_status_updated_idx", "knowledge_items_category_idx", "knowledge_tags_tag_idx"]));
  });
  it("slug là duy nhất", async () => {
    await item("u1", "same");
    await expect(item("u2", "same")).rejects.toThrow(/UNIQUE/);
  });
  it("chặn status và type lạ", async () => {
    await expect(item("s1", "s1", "archived")).rejects.toThrow(/CHECK/);
    await expect(run("INSERT INTO knowledge_items (id, title, slug, type, created_at, updated_at) VALUES ('s2','t','s2','other',1,1)"))
      .rejects.toThrow(/CHECK/);
  });
  it("xóa bài kéo theo bản nháp và tag link; xóa tag gỡ link", async () => {
    await item("d1");
    await item("d2");
    await run("INSERT INTO tags (id, name, slug) VALUES ('t1','t1','t1'), ('t2','t2','t2')");
    await run("INSERT INTO knowledge_tags (knowledge_id, tag_id) VALUES ('d1','t1'), ('d2','t2')");
    await run("INSERT INTO knowledge_drafts (knowledge_id, payload, updated_at) VALUES ('d1','{}',1)");
    await run("DELETE FROM knowledge_items WHERE id = 'd1'");
    await run("DELETE FROM tags WHERE id = 't2'");
    expect(await all("SELECT * FROM knowledge_drafts WHERE knowledge_id = 'd1'")).toEqual([]);
    expect(await all("SELECT * FROM knowledge_tags WHERE knowledge_id IN ('d1','d2')")).toEqual([]);
  });
  it("không xóa được category còn con hoặc còn bài", async () => {
    await category("p");
    await category("child", "p");
    await item("in-child", "in-child", "draft", "child");
    await expect(run("DELETE FROM categories WHERE id = 'p'")).rejects.toThrow(/FOREIGN KEY/);
    await expect(run("DELETE FROM categories WHERE id = 'child'")).rejects.toThrow(/FOREIGN KEY/);
  });
  it("tìm theo tiền tố trong FTS", async () => {
    await run("INSERT INTO knowledge_fts (knowledge_id, title, summary, body) VALUES ('f1','hook','','usedebounce use debounce')");
    expect(await all("SELECT knowledge_id FROM knowledge_fts WHERE knowledge_fts MATCH ?", '"debou"*'))
      .toEqual([{ knowledge_id: "f1" }]);
  });
});
