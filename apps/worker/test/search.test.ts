import { env } from "cloudflare:workers";
import type { AdminKnowledge, KnowledgeFields } from "@devspace/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { admin, call, ORIGIN, reset } from "./helpers";
import { knowledgeRepository } from "../src/repos/knowledge";
import { matchQuery } from "../src/repos/search";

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

describe("ghi bị từ chối ở repository", () => {
  it("version cũ ném conflict và không đổi index", async () => {
    const live = await publish(await create({ title: "Gốc" }));
    const repo = knowledgeRepository(env.DB);
    const state = (await repo.get(live.id))!;
    const before = await indexed();
    const next = { ...state, item: { ...state.item, title: "Mới", contentMarkdown: "khac" } };
    await expect(repo.update(next, live.updatedAt - 1)).rejects.toMatchObject({ code: "conflict" });
    expect(await indexed()).toEqual(before);
  });
  it("slug trùng ném lỗi và không để lại dòng FTS", async () => {
    await publish(await create());
    const repo = knowledgeRepository(env.DB);
    const other = await create({ title: "Hai", slug: "hai" });
    const state = (await repo.get(other.id))!;
    const before = await indexed();
    const next = { ...state, item: { ...state.item, slug: "debounce", status: "published" as const } };
    await expect(repo.update(next, other.updatedAt)).rejects.toThrow();
    expect(await indexed()).toEqual(before);
  });
});

describe("matchQuery", () => {
  it.each([
    ["useDebounce", '"usedebounce"* "use"* "debounce"*'],
    [" ?! ", null],
    ['say "hi" AND -x*', '"say"* "hi"* "and"* "x"*'],
  ])("%j thành %j", (q, expected) => {
    expect(matchQuery(q)).toBe(expected);
  });
});

type Hit = { slug: string };
const find = async (query: string) => {
  const res = await call(`/api/v1/knowledge?${query}`);
  expect(res.status).toBe(200);
  const page = (await res.json()) as { items: Hit[]; total: number };
  return { slugs: page.items.map((i) => i.slug), total: page.total };
};
const live = async (patch: Partial<KnowledgeFields>) => publish(await create(patch));

describe("q trên danh sách public", () => {
  beforeEach(async () => {
    await env.DB.prepare("INSERT INTO categories (id,name,slug,parent_id) VALUES ('c1','Web','web',NULL)").run();
    await env.DB.prepare("INSERT INTO tags (id,name,slug) VALUES ('t1','Hooks','hooks')").run();
  });

  it("tìm không dấu: dong bo ra Đồng bộ", async () => {
    await live({ title: "Đồng bộ dữ liệu", slug: "dong-bo" });
    await live({ title: "Khác", slug: "khac" });
    expect((await find("q=dong%20bo")).slugs).toEqual(["dong-bo"]);
    expect((await find(`q=${encodeURIComponent("Đồng".normalize("NFD"))}`)).slugs).toEqual(["dong-bo"]);
  });
  it("debounce và debou ra bài chứa useDebounce", async () => {
    await live({ title: "Hook", slug: "hook", contentMarkdown: "```ts\nconst v = useDebounce(x)\n```" });
    expect((await find("q=debounce")).slugs).toEqual(["hook"]);
    expect((await find("q=debou")).slugs).toEqual(["hook"]);
  });
  it("nhiều từ phải khớp tất cả", async () => {
    await live({ title: "Alpha beta", slug: "ab" });
    await live({ title: "Alpha gamma", slug: "ag" });
    expect((await find("q=alpha%20beta")).slugs).toEqual(["ab"]);
  });
  it("title khớp xếp trước body khớp dù publish sớm hơn, và q bỏ qua sort", async () => {
    await live({ title: "Zeta", slug: "in-body", contentMarkdown: "nói về cache" });
    await live({ title: "Cache", slug: "in-title" });
    expect((await find("q=cache")).slugs).toEqual(["in-title", "in-body"]);
    expect((await find("q=cache&sort=title")).slugs).toEqual(["in-title", "in-body"]);
  });
  it("kết hợp bộ lọc và phân trang", async () => {
    await live({ title: "Cache một", slug: "a", type: "hook", categoryId: "c1", tagIds: ["t1"] });
    await live({ title: "Cache hai", slug: "b", type: "note" });
    await live({ title: "Cache ba", slug: "c", type: "hook" });
    expect(await find("q=cache&type=hook")).toMatchObject({ total: 2 });
    expect((await find("q=cache&category=web&tag=hooks")).slugs).toEqual(["a"]);
    const second = await find("q=cache&pageSize=1&page=2");
    expect(second.total).toBe(3);
    expect(second.slugs).toHaveLength(1);
  });
  it("không tìm thấy bài nháp hay bài đã unpublish", async () => {
    await create({ title: "Nhap secret", slug: "nhap" });
    const gone = await live({ title: "Secret cũ", slug: "cu" });
    await ok(await admin("POST", `/knowledge/${gone.id}/unpublish`, { updatedAt: gone.updatedAt }));
    expect(await find("q=secret")).toEqual({ slugs: [], total: 0 });
  });
  it.each(['"', "*", "-", "AND", "NEAR(", '"a', "()", "OR NOT"])("q=%s không gây lỗi", async (q) => {
    await live({ title: "Một bài", slug: "mot" });
    const res = await call(`/api/v1/knowledge?q=${encodeURIComponent(q)}`);
    expect(res.status).toBe(200);
  });
  it.each(["", "%20%20", "%3F!"])("q=%s như không có q", async (q) => {
    await live({ title: "Một bài", slug: "mot" });
    expect((await find(`q=${q}`)).slugs).toEqual(["mot"]);
  });
  it("q dài hơn 200 ký tự bị 400", async () => {
    expect((await call(`/api/v1/knowledge?q=${"a".repeat(201)}`)).status).toBe(400);
  });
});

describe("POST /admin/search/reindex", () => {
  const run = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args).run();
  const seed = (id: string, patch: Record<string, unknown> = {}) => {
    const row = { id, title: `Bài ${id}`, slug: id, summary: "", type: "note", content_markdown: "nội dung", language: null,
      category_id: null, status: "published", is_favorite: 0, created_at: 1, updated_at: 1, published_at: 1, ...patch };
    const keys = Object.keys(row);
    return run(`INSERT INTO knowledge_items (${keys}) VALUES (${keys.map(() => "?")})`, ...Object.values(row));
  };
  const reindex = async (cursor: string | null) => {
    const res = await admin("POST", "/search/reindex", { cursor });
    expect(res.status).toBe(200);
    return (await res.json()) as { indexed: number; cursor: string | null };
  };
  const ids = async () => (await indexed()).map((row) => row.id);

  it("dựng lại từ đầu: thêm bài chưa index, bỏ dòng mồ côi, bỏ bản nháp", async () => {
    await seed("a");
    await seed("b");
    await seed("c");
    await seed("d", { status: "draft", published_at: null });
    await run("INSERT INTO knowledge_fts (knowledge_id, title, summary, body) VALUES ('ghost','ma','','')");
    expect(await reindex(null)).toEqual({ indexed: 3, cursor: null });
    expect(await ids()).toEqual(["a", "b", "c"]);
    const res = await call("/api/v1/knowledge?q=bai");
    expect(((await res.json()) as { total: number }).total).toBe(3);
  });
  it("25 bài: ba lượt 10, 10, 5 theo cursor", async () => {
    for (let n = 0; n < 25; n++) await seed(`k${String(n).padStart(2, "0")}`);
    const first = await reindex(null);
    expect(first).toEqual({ indexed: 10, cursor: "k09" });
    expect(await ids()).toHaveLength(10);
    const second = await reindex(first.cursor);
    expect(second).toEqual({ indexed: 10, cursor: "k19" });
    expect(await ids()).toHaveLength(20);
    expect(await reindex(second.cursor)).toEqual({ indexed: 5, cursor: null });
    expect(await ids()).toHaveLength(25);
  });
  it("đúng 10 bài: lượt thứ hai trả indexed 0 và cursor null", async () => {
    for (let n = 0; n < 10; n++) await seed(`k${n}`);
    const first = await reindex(null);
    expect(first.cursor).toBe("k9");
    expect(await reindex(first.cursor)).toEqual({ indexed: 0, cursor: null });
  });
  it("gọi lại nhiều lần không nhân đôi dòng", async () => {
    await seed("a");
    await reindex(null);
    await reindex(null);
    expect(await ids()).toEqual(["a"]);
  });
  it.each([{}, { cursor: "" }, { cursor: 5 }])("body %j bị 400", async (body) => {
    expect((await admin("POST", "/search/reindex", body)).status).toBe(400);
  });
  it("cần đăng nhập và Origin", async () => {
    const json = { "Content-Type": "application/json" };
    const body = JSON.stringify({ cursor: null });
    expect((await call("/api/v1/admin/search/reindex", { method: "POST", headers: { ...json, Origin: ORIGIN }, body })).status).toBe(401);
    const { createSession } = await import("../src/auth/session");
    const token = await createSession(env.DB, Date.now());
    const noOrigin = await call("/api/v1/admin/search/reindex", {
      method: "POST", headers: { ...json, Cookie: `__Host-session=${token}` }, body,
    });
    expect(noOrigin.status).toBe(403);
  });
});
