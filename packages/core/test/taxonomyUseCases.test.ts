import { beforeEach, describe, expect, it } from "vitest";
import { categoryUseCases, tagUseCases } from "../src";
import { memoryDeps } from "./memory";

let m: ReturnType<typeof memoryDeps>;
const base = { parentId: null, description: "", icon: null };
const cats = () => categoryUseCases(m.deps);
const tags = () => tagUseCases(m.deps);
beforeEach(() => { m = memoryDeps(); });

describe("category", () => {
  it("sinh slug từ tên tiếng Việt và xếp cuối trong parent", async () => {
    const a = await cats().create({ ...base, name: "Đồng bộ" });
    const b = await cats().create({ ...base, name: "B" });
    const child = await cats().create({ ...base, name: "C", parentId: a.id });
    expect([a.slug, a.sortOrder, b.sortOrder, child.sortOrder]).toEqual(["dong-bo", 0, 1, 0]);
  });
  it.each(["###", "日本語"])("tên %s không sinh được slug", async (name) => {
    await expect(cats().create({ ...base, name })).rejects.toMatchObject({ code: "validation" });
  });
  it("slug sai mẫu hoặc trùng", async () => {
    await cats().create({ ...base, name: "A" });
    await expect(cats().create({ ...base, name: "x", slug: "Bad Slug" })).rejects.toMatchObject({ code: "validation" });
    await expect(cats().create({ ...base, name: "x", slug: "a" })).rejects.toMatchObject({ code: "slug_taken" });
  });
  it("update giữ slug, chặn vòng", async () => {
    const a = await cats().create({ ...base, name: "A" });
    const b = await cats().create({ ...base, name: "B", parentId: a.id });
    expect((await cats().update(a.id, { ...base, name: "Renamed" })).slug).toBe("a");
    await expect(cats().update(a.id, { ...base, name: "A", parentId: b.id })).rejects.toMatchObject({ code: "category_cycle" });
  });
  it("không xóa category còn con", async () => {
    const a = await cats().create({ ...base, name: "A" });
    const b = await cats().create({ ...base, name: "B", parentId: a.id });
    await expect(cats().remove(a.id)).rejects.toMatchObject({ code: "category_in_use" });
    await cats().remove(b.id);
    await cats().remove(a.id);
    await expect(cats().remove(a.id)).rejects.toMatchObject({ code: "not_found" });
  });
  it("reorder kiểm ID", async () => {
    const a = await cats().create({ ...base, name: "A" });
    const b = await cats().create({ ...base, name: "B" });
    await cats().reorder([b.id, a.id]);
    expect(m.categories.map((c) => c.sortOrder)).toEqual([1, 0]);
    await expect(cats().reorder([a.id, a.id])).rejects.toMatchObject({ code: "validation" });
    await expect(cats().reorder(["nope"])).rejects.toMatchObject({ code: "validation" });
  });
});

describe("tag", () => {
  it("tạo, đổi tên, trùng, xóa", async () => {
    const tag = await tags().create({ name: "React" });
    expect(tag.slug).toBe("react");
    await expect(tags().create({ name: "react" })).rejects.toMatchObject({ code: "slug_taken" });
    expect(await tags().update(tag.id, { name: "ReactJS" })).toMatchObject({ name: "ReactJS", slug: "react" });
    await tags().remove(tag.id);
    await expect(tags().update(tag.id, { name: "x" })).rejects.toMatchObject({ code: "not_found" });
  });
});
