import { env } from "cloudflare:workers";
import type { AdminKnowledge, KnowledgeFields } from "@devspace/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { repositories } from "../src/services";
import { admin, reset } from "./helpers";

const fields = (patch: Partial<KnowledgeFields> = {}): KnowledgeFields => ({
  title: "Debounce", slug: "debounce", summary: "", type: "hook", contentMarkdown: "body", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null, ...patch,
});
const ok = async (res: Response, status = 200) => {
  expect(res.status).toBe(status);
  return (await res.json()) as AdminKnowledge;
};
const error = async (res: Response) => [res.status, ((await res.json()) as { error: { code: string } }).error.code];
const create = async (patch: Partial<KnowledgeFields> = {}) => ok(await admin("POST", "/knowledge", fields(patch)), 201);
const publish = async (k: AdminKnowledge) => ok(await admin("POST", `/knowledge/${k.id}/publish`, { updatedAt: k.updatedAt }));
const save = (k: AdminKnowledge, patch: Partial<KnowledgeFields>) =>
  admin("PATCH", `/knowledge/${k.id}`, { updatedAt: k.updatedAt, fields: fields(patch) });
const dump = async () => Promise.all(["knowledge_items", "knowledge_tags", "knowledge_drafts"].map(
  async (t) => (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results));

beforeEach(async () => {
  await reset();
  await env.DB.prepare("INSERT INTO tags (id,name,slug) VALUES ('t1','a','a'),('t2','b','b')").run();
});

describe("vòng đời qua API", () => {
  it("tạo, đọc, publish, sửa thành bản nháp, discard", async () => {
    const created = await create({ tagIds: ["t1"] });
    expect(created).toMatchObject({ status: "draft", hasDraft: false, publishedSlug: null, fields: { tagIds: ["t1"] } });
    expect(await ok(await admin("GET", `/knowledge/${created.id}`))).toEqual(created);
    const live = await publish(created);
    expect(live).toMatchObject({ status: "published", publishedSlug: "debounce" });
    const edited = await ok(await save(live, { title: "New", slug: "new", tagIds: ["t2"] }));
    expect(edited).toMatchObject({ hasDraft: true, publishedSlug: "debounce", fields: { title: "New", tagIds: ["t2"] } });
    expect((await env.DB.prepare("SELECT title FROM knowledge_items").first())?.title).toBe("Debounce");
    const back = await ok(await admin("DELETE", `/knowledge/${created.id}/draft`, { updatedAt: edited.updatedAt }));
    expect(back).toMatchObject({ hasDraft: false, fields: { title: "Debounce", tagIds: ["t1"] } });
  });
  it("publish kèm fields, unpublish, favorite, xóa", async () => {
    const live = await publish(await create());
    const next = await ok(await admin("POST", `/knowledge/${live.id}/publish`, { updatedAt: live.updatedAt, fields: fields({ title: "V2", tagIds: ["t2"] }) }));
    expect(next.fields).toMatchObject({ title: "V2", tagIds: ["t2"] });
    const fav = await ok(await admin("PUT", `/knowledge/${live.id}/favorite`, { isFavorite: true }));
    expect(fav).toMatchObject({ isFavorite: true, updatedAt: next.updatedAt });
    const off = await ok(await admin("POST", `/knowledge/${live.id}/unpublish`, { updatedAt: fav.updatedAt }));
    expect(off).toMatchObject({ status: "draft", publishedSlug: null });
    expect((await admin("DELETE", `/knowledge/${live.id}`, { updatedAt: off.updatedAt })).status).toBe(204);
    expect(await dump()).toEqual([[], [], []]);
  });
  it("tag bị xóa trong bản nháp không chặn publish", async () => {
    const live = await publish(await create());
    const edited = await ok(await save(live, { tagIds: ["t1", "t2"] }));
    await admin("DELETE", "/tags/t2");
    expect((await publish(edited)).fields.tagIds).toEqual(["t1"]);
  });
  it("tag bị xóa không còn trong bản nháp trả về, nên Save lại được", async () => {
    const live = await publish(await create());
    await ok(await save(live, { tagIds: ["t1", "t2"] }));
    await admin("DELETE", "/tags/t2");
    const reopened = await ok(await admin("GET", `/knowledge/${live.id}`));
    expect(reopened.fields.tagIds).toEqual(["t1"]);
    const saved = await ok(await admin("PATCH", `/knowledge/${live.id}`, {
      updatedAt: reopened.updatedAt, fields: { ...reopened.fields, title: "Fixed typo" },
    }));
    expect(saved.fields).toMatchObject({ title: "Fixed typo", tagIds: ["t1"] });
  });
});

describe("chống ghi đè và lỗi", () => {
  it("request dựa trên phiên bản cũ bị 409 và không đổi gì", async () => {
    const live = await publish(await create({ tagIds: ["t1"] }));
    await ok(await save(live, { title: "First" }));
    const before = await dump();
    for (const res of [
      await save(live, { title: "Second", tagIds: ["t2"] }),
      await admin("POST", `/knowledge/${live.id}/publish`, { updatedAt: live.updatedAt }),
      await admin("POST", `/knowledge/${live.id}/unpublish`, { updatedAt: live.updatedAt }),
      await admin("DELETE", `/knowledge/${live.id}/draft`, { updatedAt: live.updatedAt }),
      await admin("DELETE", `/knowledge/${live.id}`, { updatedAt: live.updatedAt }),
    ]) expect(await error(res)).toEqual([409, "conflict"]);
    expect(await dump()).toEqual(before);
  });
  it("guard của repository chặn cả khi phiên bản đổi sau lúc đọc", async () => {
    const created = await create({ tagIds: ["t1"] });
    const repo = repositories(env.DB).knowledge;
    const state = (await repo.get(created.id))!;
    await ok(await save(created, { title: "Other tab" }));
    const before = await dump();
    const stale = { item: { ...state.item, title: "Lost", tagIds: ["t2"] }, draft: null };
    await expect(repo.update(stale, created.updatedAt)).rejects.toMatchObject({ code: "conflict" });
    await expect(repo.delete(created.id, created.updatedAt)).rejects.toMatchObject({ code: "conflict" });
    expect(await dump()).toEqual(before);
  });
  it("slug trùng bài và bản nháp khác", async () => {
    const live = await publish(await create());
    await ok(await save(live, { slug: "reserved" }));
    for (const slug of ["debounce", "reserved"]) {
      expect(await error(await admin("POST", "/knowledge", fields({ slug })))).toEqual([409, "slug_taken"]);
    }
  });
  it("lỗi input", async () => {
    expect(await error(await admin("POST", "/knowledge", fields({ categoryId: "nope" })))).toEqual([400, "validation"]);
    expect(await error(await admin("POST", "/knowledge", fields({ tagIds: ["nope"] })))).toEqual([400, "validation"]);
    expect(await error(await admin("POST", "/knowledge", fields({ sourceUrl: "javascript:alert(1)" })))).toEqual([400, "validation"]);
    expect(await error(await admin("POST", "/knowledge", fields({ contentMarkdown: "ệ".repeat(34134) })))).toEqual([413, "content_too_large"]);
    expect(await error(await admin("POST", "/knowledge", "{"))).toEqual([400, "validation"]);
    expect(await error(await admin("GET", "/knowledge/nope"))).toEqual([404, "not_found"]);
    expect(await error(await admin("GET", "/knowledge?page=0"))).toEqual([400, "validation"]);
  });
});

describe("danh sách admin", () => {
  it("lọc status, tìm không dấu theo title đang sửa, phân trang", async () => {
    await create({ title: "Đóng gói", slug: "dong-goi" });
    const live = await publish(await create({ title: "Old", slug: "old" }));
    await ok(await save(live, { title: "Đồng bộ", slug: "old" }));
    const list = async (query: string) => (await admin("GET", `/knowledge${query}`)).json() as Promise<{ items: { title: string; hasDraft: boolean }[]; total: number }>;
    expect((await list("")).items.map((i) => [i.title, i.hasDraft])).toEqual([["Đồng bộ", true], ["Đóng gói", false]]);
    expect((await list("?q=dong")).total).toBe(2);
    expect((await list("?q=DONG%20GOI")).items.map((i) => i.title)).toEqual(["Đóng gói"]);
    expect((await list("?status=published")).total).toBe(1);
    expect(await list("?pageSize=1&page=2")).toMatchObject({ total: 2, items: [{ title: "Đóng gói" }] });
    expect((await list("?page=9")).items).toEqual([]);
  });
});
