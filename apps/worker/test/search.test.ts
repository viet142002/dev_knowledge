import { env } from "cloudflare:workers";
import type { AdminKnowledge, KnowledgeFields } from "@devspace/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { admin, reset } from "./helpers";

const fields = (patch: Partial<KnowledgeFields> = {}): KnowledgeFields => ({
  title: "Debounce", slug: "debounce", summary: "", type: "hook", contentMarkdown: "body", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null, ...patch,
});
const ok = async (res: Response, status = 200) => {
  expect(res.status).toBe(status);
  return (await res.json()) as AdminKnowledge;
};
const create = async (patch: Partial<KnowledgeFields> = {}) => ok(await admin("POST", "/knowledge", fields(patch)), 201);
const publish = async (k: AdminKnowledge) => ok(await admin("POST", `/knowledge/${k.id}/publish`, { updatedAt: k.updatedAt }));
const save = (k: AdminKnowledge, patch: Partial<KnowledgeFields>) =>
  admin("PATCH", `/knowledge/${k.id}`, { updatedAt: k.updatedAt, fields: fields(patch) });
const indexed = async () =>
  (await env.DB.prepare("SELECT knowledge_id AS id, title, summary, body FROM knowledge_fts ORDER BY knowledge_id").all()).results;

beforeEach(reset);

describe("index theo bài published", () => {
  it("publish thêm dòng FTS đã chuẩn hóa", async () => {
    const live = await publish(await create({
      title: "Đồng bộ useDebounce", summary: "Trễ giá trị", contentMarkdown: "Dùng `useDebounce` để trễ",
    }));
    const rows = await indexed();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: live.id, title: "dong bo usedebounce use debounce", summary: "tre gia tri" });
    expect(String(rows[0]!.body)).toContain("debounce");
  });
  it("bài nháp không vào index", async () => {
    await create();
    expect(await indexed()).toEqual([]);
  });
  it("sửa bản nháp của bài đang published không đổi nội dung đã index", async () => {
    const live = await publish(await create({ title: "Gốc", contentMarkdown: "noidunggoc" }));
    await ok(await save(live, { title: "Khác", slug: "khac", contentMarkdown: "noidungnhap" }));
    const rows = await indexed();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ title: "goc", body: "noidunggoc" });
  });
  it("publish lại bản đã sửa thì index đổi", async () => {
    const live = await publish(await create({ title: "Gốc" }));
    const edited = await ok(await save(live, { title: "Mới", slug: "moi" }));
    await publish(edited);
    expect(await indexed()).toMatchObject([{ title: "moi" }]);
  });
  it("unpublish gỡ dòng FTS", async () => {
    const live = await publish(await create());
    await ok(await admin("POST", `/knowledge/${live.id}/unpublish`, { updatedAt: live.updatedAt }));
    expect(await indexed()).toEqual([]);
  });
  it("xóa bài gỡ dòng FTS", async () => {
    const live = await publish(await create());
    const res = await admin("DELETE", `/knowledge/${live.id}`, { updatedAt: live.updatedAt });
    expect(res.status).toBe(204);
    expect(await indexed()).toEqual([]);
  });
  it("ghi bị 409 không đổi index", async () => {
    const live = await publish(await create({ title: "Gốc" }));
    await ok(await save(live, { title: "Nháp", slug: "nhap" }));
    const stale = await publish(await create({ title: "Hai", slug: "hai" }));
    const before = await indexed();
    const res = await admin("POST", `/knowledge/${stale.id}/publish`, { updatedAt: stale.updatedAt - 1 });
    expect(res.status).toBe(409);
    expect(await indexed()).toEqual(before);
  });
  it("slug trùng khi tạo không để lại dòng FTS", async () => {
    await publish(await create());
    const before = await indexed();
    const res = await admin("POST", "/knowledge", fields());
    expect(res.status).toBe(409);
    expect(await indexed()).toEqual(before);
  });
});
