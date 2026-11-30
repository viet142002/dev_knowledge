import type { KnowledgeFields } from "@devspace/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { knowledgeUseCases } from "../src";
import { memoryDeps } from "./memory";

const fields = (patch: Partial<KnowledgeFields> = {}): KnowledgeFields => ({
  title: "Debounce", slug: "debounce", summary: "", type: "hook", contentMarkdown: "body", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null, ...patch,
});
let m: ReturnType<typeof memoryDeps>;
let use: ReturnType<typeof knowledgeUseCases>;
const rejects = (promise: Promise<unknown>, code: string, field?: string) =>
  expect(promise).rejects.toMatchObject({ code, ...(field ? { fields: { [field]: expect.any(String) } } : {}) });
const published = async (patch: Partial<KnowledgeFields> = {}) => {
  const created = await use.create(fields(patch));
  return use.publish(created.item.id, created.item.updatedAt);
};

beforeEach(() => {
  m = memoryDeps();
  m.tags.push({ id: "t1", name: "a", slug: "a" }, { id: "t2", name: "b", slug: "b" });
  use = knowledgeUseCases(m.deps);
});

describe("create và save", () => {
  it("tạo bài, bỏ tag trùng", async () => {
    const state = await use.create(fields({ tagIds: ["t1", "t1"] }));
    expect(state.item).toMatchObject({ id: "id1", status: "draft", tagIds: ["t1"], updatedAt: 1000 });
    expect(await use.get("id1")).toEqual(state);
  });
  it("tham chiếu không tồn tại là lỗi validation", async () => {
    await rejects(use.create(fields({ categoryId: "nope" })), "validation", "categoryId");
    await rejects(use.create(fields({ tagIds: ["nope"] })), "validation", "tagIds");
    expect(m.items.size).toBe(0);
  });
  it("slug trùng bài khác hoặc bản nháp khác", async () => {
    const first = await published();
    await use.save(first.item.id, fields({ slug: "next" }), first.item.updatedAt);
    await rejects(use.create(fields({ slug: "debounce" })), "slug_taken", "slug");
    await rejects(use.create(fields({ slug: "next" })), "slug_taken", "slug");
  });
  it("giữ slug của chính mình thì được", async () => {
    const state = await use.create(fields());
    await expect(use.save(state.item.id, fields({ title: "New" }), state.item.updatedAt)).resolves.toBeTruthy();
  });
  it("phiên bản luôn tăng khi đồng hồ không nhích", async () => {
    const a = await use.create(fields());
    const b = await use.save(a.item.id, fields(), a.item.updatedAt);
    expect(b.item.updatedAt).toBe(1001);
    await rejects(use.save(a.item.id, fields(), a.item.updatedAt), "conflict");
  });
  it("không tìm thấy bài", async () => {
    await rejects(use.get("x"), "not_found");
    await rejects(use.save("x", fields(), 1), "not_found");
    await rejects(use.remove("x", 1), "not_found");
    await rejects(use.setFavorite("x", true), "not_found");
  });
});

describe("vòng đời", () => {
  it("publish kèm fields chỉ ghi một lần", async () => {
    const state = await published();
    const update = vi.spyOn(m.deps.knowledge, "update");
    m.setClock(2000);
    const next = await use.publish(state.item.id, state.item.updatedAt, fields({ title: "New", slug: "new" }));
    expect(next).toMatchObject({ item: { title: "New", slug: "new", updatedAt: 2000 }, draft: null });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0]![1]).toBe(state.item.updatedAt);
  });
  it("publish và unpublish bỏ qua tag đã xóa", async () => {
    const state = await published({ tagIds: ["t1"] });
    const saved = await use.save(state.item.id, fields({ tagIds: ["t1", "t2"] }), state.item.updatedAt);
    await m.deps.tags.delete("t2");
    const version = saved.draft!.updatedAt;
    expect((await use.publish(state.item.id, version)).item.tagIds).toEqual(["t1"]);
    const other = await published({ slug: "o", tagIds: ["t1"] });
    await m.deps.tags.delete("t1");
    expect((await use.unpublish(other.item.id, other.item.updatedAt)).item.tagIds).toEqual([]);
  });
  it("publish kiểm lại slug của bản nháp", async () => {
    const state = await published();
    const saved = await use.save(state.item.id, fields({ slug: "later" }), state.item.updatedAt);
    m.items.set("intruder", structuredClone({ item: { ...state.item, id: "intruder", slug: "later" }, draft: null }));
    await rejects(use.publish(state.item.id, saved.draft!.updatedAt), "slug_taken", "slug");
  });
  it("discard, favorite, remove", async () => {
    const state = await published();
    const saved = await use.save(state.item.id, fields({ title: "New" }), state.item.updatedAt);
    expect((await use.setFavorite(state.item.id, true)).draft?.updatedAt).toBe(saved.draft!.updatedAt);
    await rejects(use.remove(state.item.id, state.item.updatedAt), "conflict");
    expect((await use.discardDraft(state.item.id, saved.draft!.updatedAt)).draft).toBeNull();
    await use.remove(state.item.id, state.item.updatedAt);
    expect(m.items.size).toBe(0);
  });
});
