import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { admin, reset } from "./helpers";

type Row = { id: string; slug: string; sortOrder: number };
const created = async (path: string, body: unknown) => {
  const res = await admin("POST", path, body);
  expect(res.status).toBe(201);
  return (await res.json()) as Row;
};
const code = async (res: Response) => [res.status, ((await res.json()) as { error: { code: string } }).error.code];

beforeEach(async () => { await reset(); });

describe("category", () => {
  it("tạo, sửa, sắp xếp, xóa", async () => {
    const a = await created("/categories", { name: "Alpha" });
    const b = await created("/categories", { name: "Beta" });
    expect([a.slug, a.sortOrder, b.sortOrder]).toEqual(["alpha", 0, 1]);
    expect((await admin("PATCH", `/categories/${a.id}`, { name: "Alpha 2", description: "d" })).status).toBe(200);
    expect((await admin("PUT", "/categories/reorder", { ids: [b.id, a.id] })).status).toBe(204);
    const rows = await env.DB.prepare("SELECT id FROM categories ORDER BY sort_order").all();
    expect(rows.results.map((r) => r.id)).toEqual([b.id, a.id]);
    expect((await admin("DELETE", `/categories/${a.id}`)).status).toBe(204);
    expect(await code(await admin("DELETE", `/categories/${a.id}`))).toEqual([404, "not_found"]);
  });
  it("ánh xạ lỗi domain", async () => {
    const a = await created("/categories", { name: "A" });
    const b = await created("/categories", { name: "B", parentId: a.id });
    expect(await code(await admin("DELETE", `/categories/${a.id}`))).toEqual([409, "category_in_use"]);
    expect(await code(await admin("PATCH", `/categories/${a.id}`, { name: "A", parentId: b.id }))).toEqual([400, "category_cycle"]);
    expect(await code(await admin("POST", "/categories", { name: "a" }))).toEqual([409, "slug_taken"]);
    expect(await code(await admin("POST", "/categories", { name: "x", parentId: "nope" }))).toEqual([400, "validation"]);
  });
  it("category chỉ còn bản nháp tham chiếu không xóa được", async () => {
    const a = await created("/categories", { name: "A" });
    await env.DB.prepare("INSERT INTO knowledge_items (id,title,slug,type,created_at,updated_at) VALUES ('k','t','k','note',1,1)").run();
    await env.DB.prepare("INSERT INTO knowledge_drafts (knowledge_id,payload,updated_at) VALUES ('k',?,2)")
      .bind(JSON.stringify({ categoryId: a.id, slug: "k" })).run();
    expect(await code(await admin("DELETE", `/categories/${a.id}`))).toEqual([409, "category_in_use"]);
  });
});

describe("tag và input", () => {
  it("tạo, đổi tên, xóa", async () => {
    const tag = await created("/tags", { name: "React" });
    expect((await admin("PATCH", `/tags/${tag.id}`, { name: "ReactJS" })).status).toBe(200);
    expect((await admin("DELETE", `/tags/${tag.id}`)).status).toBe(204);
  });
  it.each(["not json", "", "null", "[]", JSON.stringify({ name: 1 })])("body %j trả 400 JSON", async (body) => {
    expect(await code(await admin("POST", "/tags", body))).toEqual([400, "validation"]);
  });
  it("báo field sai", async () => {
    const res = await admin("POST", "/tags", {});
    expect(await res.json()).toMatchObject({ error: { code: "validation", fields: { name: expect.any(String) } } });
  });
  it("body quá lớn trả 413", async () => {
    expect(await code(await admin("POST", "/tags", { name: "a".repeat(800_000) }))).toEqual([413, "content_too_large"]);
  });
});
